package cache

import (
	"context"
	"strconv"
	"sync"
	"time"
)

// Mem is an in-memory Store for tests.
type Mem struct {
	mu    sync.Mutex
	kv    map[string]memVal
	dels  [][]string
	incrs [][]string
}

type memVal struct {
	v   string
	ttl time.Duration
	exp time.Time
}

func NewMem() *Mem {
	return &Mem{kv: map[string]memVal{}}
}

func (m *Mem) Get(_ context.Context, key string) (string, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	val, ok := m.kv[key]
	if !ok {
		return "", false, nil
	}
	if !val.exp.IsZero() && !val.exp.After(time.Now()) {
		delete(m.kv, key)
		return "", false, nil
	}
	return val.v, true, nil
}

func (m *Mem) Set(_ context.Context, key, val string, ttl time.Duration) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	item := memVal{v: val, ttl: ttl}
	if ttl > 0 {
		item.exp = time.Now().Add(ttl)
	}
	m.kv[key] = item
	return nil
}

func (m *Mem) SetNX(_ context.Context, key, val string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if cur, ok := m.kv[key]; ok && (cur.exp.IsZero() || cur.exp.After(time.Now())) {
		return false, nil
	}
	m.kv[key] = memVal{v: val}
	return true, nil
}

func (m *Mem) Apply(_ context.Context, del, incr []string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.dels = append(m.dels, append([]string(nil), del...))
	m.incrs = append(m.incrs, append([]string(nil), incr...))
	for _, key := range del {
		delete(m.kv, key)
	}
	for _, key := range incr {
		n, _ := strconv.ParseInt(m.kv[key].v, 10, 64)
		m.kv[key] = memVal{v: strconv.FormatInt(n+1, 10)}
	}
	return nil
}

func (m *Mem) Publish(context.Context, string) error { return nil }

func (m *Mem) Dels() [][]string {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([][]string, len(m.dels))
	for i, row := range m.dels {
		out[i] = append([]string(nil), row...)
	}
	return out
}

func (m *Mem) Incrs() [][]string {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([][]string, len(m.incrs))
	for i, row := range m.incrs {
		out[i] = append([]string(nil), row...)
	}
	return out
}

func (m *Mem) TTL(key string) (time.Duration, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	val, ok := m.kv[key]
	if !ok {
		return 0, false
	}
	return val.ttl, true
}

func (m *Mem) Value(key string) (string, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	val, ok := m.kv[key]
	if !ok {
		return "", false
	}
	return val.v, true
}
