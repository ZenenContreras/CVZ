package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

func TestJitterStaysWithinTenPercent(t *testing.T) {
	base := 100 * time.Second
	low, high := base*9/10, base*11/10
	for i := 0; i < 100; i++ {
		got := jitter(base)
		if got < low || got > high {
			t.Fatalf("jitter %s fuera de %s..%s", got, low, high)
		}
	}
}

func TestL1HitSkipsRedisAndLoader(t *testing.T) {
	mem := NewMem()
	store := &countingStore{Store: mem}
	c := New(store)
	var loads atomic.Int32
	load := func(context.Context) (string, error) {
		loads.Add(1)
		return "caliente", nil
	}
	if _, err := GetOrLoad(context.Background(), c, "k", ProductOptions(), load); err != nil {
		t.Fatal(err)
	}
	store.gets.Store(0)
	loads.Store(0)
	got, err := GetOrLoad(context.Background(), c, "k", ProductOptions(), load)
	if err != nil || got != "caliente" || store.gets.Load() != 0 || loads.Load() != 0 {
		t.Fatalf("got %q err %v gets %d loads %d", got, err, store.gets.Load(), loads.Load())
	}
}

func TestL2HitFillsL1AndSkipsLoader(t *testing.T) {
	mem := NewMem()
	if err := mem.Set(context.Background(), "k", `"desde-redis"`, time.Minute); err != nil {
		t.Fatal(err)
	}
	store := &countingStore{Store: mem}
	c := New(store)
	var loads atomic.Int32
	load := func(context.Context) (string, error) {
		loads.Add(1)
		return "db", nil
	}
	got, err := GetOrLoad(context.Background(), c, "k", ProductOptions(), load)
	if err != nil || got != "desde-redis" || loads.Load() != 0 || store.gets.Load() != 1 {
		t.Fatalf("got %q err %v gets %d loads %d", got, err, store.gets.Load(), loads.Load())
	}
	if _, ok := c.l1.get("k"); !ok {
		t.Fatal("L2 no llenó L1")
	}
	store.gets.Store(0)
	if _, err := GetOrLoad(context.Background(), c, "k", ProductOptions(), load); err != nil {
		t.Fatal(err)
	}
	if store.gets.Load() != 0 || loads.Load() != 0 {
		t.Fatalf("gets %d loads %d", store.gets.Load(), loads.Load())
	}
}

func TestColdMissLoadsOnce(t *testing.T) {
	c := New(NewMem())
	var loads atomic.Int32
	got, err := GetOrLoad(context.Background(), c, "k", ProductOptions(), func(context.Context) (string, error) {
		loads.Add(1)
		return "db", nil
	})
	if err != nil || got != "db" || loads.Load() != 1 {
		t.Fatalf("got %q err %v loads %d", got, err, loads.Load())
	}
}

func TestStampedeOneLoadSurvivesCancel(t *testing.T) {
	c := New(NewMem())
	var loads atomic.Int32
	var waited atomic.Int32
	c.onWait = func() { waited.Add(1) }
	entered := make(chan struct{})
	release := make(chan struct{})
	ctx, cancel := context.WithCancel(context.Background())
	type result struct {
		v   string
		err error
	}
	first := make(chan result, 1)
	go func() {
		v, err := GetOrLoad(ctx, c, "hot", ProductOptions(), func(ctx context.Context) (string, error) {
			loads.Add(1)
			if ctx.Err() != nil {
				return "", errors.New("el loader vio el contexto cancelado")
			}
			close(entered)
			<-release
			return "ok", nil
		})
		first <- result{v, err}
	}()
	<-entered
	cancel()
	const extra = 49
	var wg sync.WaitGroup
	errs := make(chan error, extra)
	for i := 0; i < extra; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			got, err := GetOrLoad(context.Background(), c, "hot", ProductOptions(), func(context.Context) (string, error) {
				loads.Add(1)
				return "otro", nil
			})
			if err != nil || got != "ok" {
				errs <- errors.New(got)
			}
		}()
	}
	for waited.Load() < extra {
		time.Sleep(time.Millisecond)
	}
	close(release)
	wg.Wait()
	close(errs)
	got := <-first
	if got.err != nil || got.v != "ok" {
		t.Fatalf("primero: %q %v", got.v, got.err)
	}
	if loads.Load() != 1 {
		t.Fatalf("loads %d", loads.Load())
	}
	for err := range errs {
		t.Fatal(err)
	}
}

func TestInvalidateOrderAndSlugRename(t *testing.T) {
	mem := NewMem()
	c := New(mem)
	oldKey := ProductSlugKey("viejo")
	newKey := ProductSlugKey("nuevo")
	c.l1.set(oldKey, []byte(`"x"`), time.Hour)
	c.l1.set(newKey, []byte(`"y"`), time.Hour)
	ops := []string{"db"}
	wrapped := &orderStore{Mem: mem, ops: &ops, atPublish: func() {
		if _, ok := c.l1.get(oldKey); ok {
			t.Fatal("L1 todavía tiene el slug viejo al publicar")
		}
		if _, ok := c.l1.get(newKey); ok {
			t.Fatal("L1 todavía tiene el slug nuevo al publicar")
		}
	}}
	c.store = wrapped
	c.Invalidate(context.Background(), []string{oldKey, newKey}, []string{ListVerKey(0), ListVerKey(2)})
	if len(ops) != 3 || ops[0] != "db" || ops[1] != "redis" || ops[2] != "publish" {
		t.Fatalf("orden %v", ops)
	}
	dels := mem.Dels()
	if len(dels) != 1 || !sameSet(dels[0], []string{oldKey, newKey}) {
		t.Fatalf("del %v", dels)
	}
	incrs := mem.Incrs()
	if len(incrs) != 1 || !sameSet(incrs[0], []string{ListVerKey(0), ListVerKey(2)}) {
		t.Fatalf("incr %v", incrs)
	}
}

func TestNegativeCacheSkipsL1(t *testing.T) {
	mem := NewMem()
	c := New(mem)
	var loads atomic.Int32
	load := func(context.Context) (string, error) {
		loads.Add(1)
		return "", model.ErrNotFound
	}
	_, err := GetOrLoad(context.Background(), c, "miss", ProductOptions(), load)
	if !errors.Is(err, model.ErrNotFound) {
		t.Fatal(err)
	}
	if _, ok := c.l1.get("miss"); ok {
		t.Fatal("el centinela entró a L1")
	}
	val, ok := mem.Value("miss")
	ttl, ttlOK := mem.TTL("miss")
	if !ok || val != missingSentinel || !ttlOK || ttl != negativeTTL {
		t.Fatalf("redis %q ok %v ttl %s", val, ok, ttl)
	}
	_, err = GetOrLoad(context.Background(), c, "miss", ProductOptions(), load)
	if !errors.Is(err, model.ErrNotFound) || loads.Load() != 1 {
		t.Fatalf("err %v loads %d", err, loads.Load())
	}
	if _, ok := c.l1.get("miss"); ok {
		t.Fatal("la segunda lectura llenó L1")
	}
}

type countingStore struct {
	Store
	gets atomic.Int32
}

func (c *countingStore) Get(ctx context.Context, key string) (string, bool, error) {
	c.gets.Add(1)
	return c.Store.Get(ctx, key)
}

type orderStore struct {
	*Mem
	ops       *[]string
	atPublish func()
}

func (s *orderStore) Apply(ctx context.Context, del, incr []string) error {
	*s.ops = append(*s.ops, "redis")
	return s.Mem.Apply(ctx, del, incr)
}

func (s *orderStore) Publish(ctx context.Context, payload string) error {
	if s.atPublish != nil {
		s.atPublish()
	}
	*s.ops = append(*s.ops, "publish")
	return s.Mem.Publish(ctx, payload)
}

func sameSet(got, want []string) bool {
	if len(got) != len(want) {
		return false
	}
	seen := map[string]int{}
	for _, k := range got {
		seen[k]++
	}
	for _, k := range want {
		seen[k]--
		if seen[k] < 0 {
			return false
		}
	}
	return true
}
