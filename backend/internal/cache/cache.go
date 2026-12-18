package cache

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math/rand/v2"
	"strconv"
	"sync"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

const (
	CategoriesKey   = "v2:categories:all"
	Channel         = "cache:invalidate"
	missingSentinel = "__missing__"

	l1Categories = 5 * time.Minute
	l2Categories = 24 * time.Hour
	l1Subs       = 3 * time.Minute
	l2Subs       = 8 * time.Hour
	l1Product    = 90 * time.Second
	l2Product    = 90 * time.Minute
	l1List       = 45 * time.Second
	l2List       = 15 * time.Minute
	negativeTTL  = 45 * time.Second
	loadTimeout  = 4 * time.Second
)

type Options struct {
	L1       time.Duration
	L2       time.Duration
	Negative time.Duration
}

func CategoryOptions() Options {
	return Options{L1: l1Categories, L2: l2Categories}
}

func SubcategoryOptions() Options {
	return Options{L1: l1Subs, L2: l2Subs}
}

func ProductOptions() Options {
	return Options{L1: l1Product, L2: l2Product, Negative: negativeTTL}
}

func ListOptions() Options {
	return Options{L1: l1List, L2: l2List}
}

func SubcategoriesKey(id int64) string {
	return fmt.Sprintf("v1:subcategories:cat:%d", id)
}

func ProductSlugKey(slug string) string {
	return "v1:product:slug:" + slug
}

func ListVerKey(id int64) string {
	return fmt.Sprintf("v1:listver:cat:%d", id)
}

func ProductsKey(catID, ver int64, page, size int) string {
	return fmt.Sprintf("v1:products:cat:%d:v:%d:p:%d:n:%d", catID, ver, page, size)
}

// Store is the Redis side. Tests use Mem.
type Store interface {
	Get(ctx context.Context, key string) (string, bool, error)
	Set(ctx context.Context, key, val string, ttl time.Duration) error
	SetNX(ctx context.Context, key, val string) (bool, error)
	Apply(ctx context.Context, del, incr []string) error
	Publish(ctx context.Context, payload string) error
}

type flight struct {
	done chan struct{}
	buf  []byte
	err  error
}

type Cache struct {
	l1       *lru
	store    Store
	sub      subscriber
	mu       sync.Mutex
	inflight map[string]*flight
	onWait   func() // nil fuera de los tests de singleflight
}

type subscriber interface {
	listen(ctx context.Context, on func(string))
}

func New(store Store) *Cache {
	return &Cache{
		l1:       newLRU(maxEntries),
		store:    store,
		inflight: map[string]*flight{},
	}
}

func GetOrLoad[T any](ctx context.Context, c *Cache, key string, opt Options, load func(context.Context) (T, error)) (T, error) {
	var zero T
	if c == nil {
		return load(ctx)
	}
	if opt.L1 > 0 {
		if b, ok := c.l1.get(key); ok {
			return decode[T](b)
		}
	}
	if c.store != nil {
		raw, ok, err := c.store.Get(ctx, key)
		if err != nil {
			log.Printf("cache get %s: %v", key, err)
		} else if ok && raw == missingSentinel {
			return zero, model.ErrNotFound
		} else if ok {
			v, decErr := decode[T]([]byte(raw))
			if decErr == nil {
				if opt.L1 > 0 {
					c.l1.set(key, []byte(raw), opt.L1)
				}
				return v, nil
			}
			log.Printf("cache decode %s: %v", key, decErr)
		}
	}

	buf, err := c.singleflight(key, func() ([]byte, error) {
		loadCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), loadTimeout)
		defer cancel()
		val, loadErr := load(loadCtx)
		if loadErr != nil {
			if errors.Is(loadErr, model.ErrNotFound) && c.store != nil && opt.Negative > 0 {
				if setErr := c.store.Set(loadCtx, key, missingSentinel, opt.Negative); setErr != nil {
					log.Printf("cache negative %s: %v", key, setErr)
				}
			}
			return nil, loadErr
		}
		raw, mErr := json.Marshal(val)
		if mErr != nil {
			return nil, mErr
		}
		if c.store != nil && opt.L2 > 0 {
			if setErr := c.store.Set(loadCtx, key, string(raw), jitter(opt.L2)); setErr != nil {
				log.Printf("cache set %s: %v", key, setErr)
			}
		}
		if opt.L1 > 0 {
			c.l1.set(key, raw, opt.L1)
		}
		return raw, nil
	})
	if err != nil {
		return zero, err
	}
	return decode[T](buf)
}

func (c *Cache) singleflight(key string, fn func() ([]byte, error)) ([]byte, error) {
	c.mu.Lock()
	if f, ok := c.inflight[key]; ok {
		wait := c.onWait
		c.mu.Unlock()
		if wait != nil {
			wait()
		}
		<-f.done
		return append([]byte(nil), f.buf...), f.err
	}
	f := &flight{done: make(chan struct{})}
	c.inflight[key] = f
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		delete(c.inflight, key)
		c.mu.Unlock()
		close(f.done)
	}()
	f.buf, f.err = fn()
	return append([]byte(nil), f.buf...), f.err
}

// ListVer reads the listing counter from Redis only.
// A missing key is pinned at 1 so the next INCR leaves that page behind.
func (c *Cache) ListVer(ctx context.Context, id int64) (int64, bool) {
	if c == nil || c.store == nil {
		return 0, false
	}
	key := ListVerKey(id)
	raw, ok, err := c.store.Get(ctx, key)
	if err != nil {
		log.Printf("cache listver %s: %v", key, err)
		return 0, false
	}
	if ok {
		return parseVer(raw), true
	}
	created, err := c.store.SetNX(ctx, key, "1")
	if err != nil {
		log.Printf("cache listver set %s: %v", key, err)
		return 0, false
	}
	if created {
		return 1, true
	}
	raw, ok, err = c.store.Get(ctx, key)
	if err != nil || !ok {
		log.Printf("cache listver read %s: %v", key, err)
		return 0, false
	}
	return parseVer(raw), true
}

func parseVer(raw string) int64 {
	n, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || n < 1 {
		return 1
	}
	return n
}

// Invalidate deletes and increments in one Redis call, then drops L1, then publishes.
func (c *Cache) Invalidate(ctx context.Context, del, incr []string) {
	if c == nil {
		return
	}
	if c.store != nil && (len(del) > 0 || len(incr) > 0) {
		if err := c.store.Apply(ctx, del, incr); err != nil {
			log.Printf("cache invalidate: %v", err)
		}
	}
	for _, key := range del {
		c.l1.delete(key)
	}
	if c.store == nil || len(del) == 0 {
		return
	}
	payload, err := json.Marshal(del)
	if err != nil {
		return
	}
	if err := c.store.Publish(ctx, string(payload)); err != nil {
		log.Printf("cache publish: %v", err)
	}
}

func (c *Cache) Listen(ctx context.Context) {
	if c == nil || c.sub == nil {
		return
	}
	go func() {
		for ctx.Err() == nil {
			c.sub.listen(ctx, c.applyRemote)
			if ctx.Err() != nil {
				return
			}
			select {
			case <-ctx.Done():
				return
			case <-time.After(time.Second):
			}
		}
	}()
}

func (c *Cache) applyRemote(payload string) {
	var keys []string
	if err := json.Unmarshal([]byte(payload), &keys); err != nil {
		log.Printf("cache invalidate payload: %v", err)
		return
	}
	for _, key := range keys {
		c.l1.delete(key)
	}
}

func jitter(ttl time.Duration) time.Duration {
	if ttl <= 0 {
		return 0
	}
	pct := 90 + rand.IntN(21)
	return ttl * time.Duration(pct) / 100
}

func decode[T any](b []byte) (T, error) {
	var v T
	err := json.Unmarshal(b, &v)
	return v, err
}
