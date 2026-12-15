package cache

import (
	"container/list"
	"sync"
	"time"
)

// shortcut: 1500 entradas, no tope en bytes; subirlo si el JSON medio pasa de ~20 KB.
const maxEntries = 1500

type item struct {
	key string
	val []byte
	exp time.Time
}

type lru struct {
	mu  sync.Mutex
	max int
	ll  *list.List
	m   map[string]*list.Element
}

func newLRU(max int) *lru {
	return &lru{max: max, ll: list.New(), m: map[string]*list.Element{}}
}

func (l *lru) get(key string) ([]byte, bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	el, ok := l.m[key]
	if !ok {
		return nil, false
	}
	it := el.Value.(*item)
	if !it.exp.After(time.Now()) {
		l.remove(el)
		return nil, false
	}
	l.ll.MoveToFront(el)
	return append([]byte(nil), it.val...), true
}

func (l *lru) set(key string, val []byte, ttl time.Duration) {
	if ttl <= 0 || l.max < 1 {
		return
	}
	buf := append([]byte(nil), val...)
	l.mu.Lock()
	defer l.mu.Unlock()
	if el, ok := l.m[key]; ok {
		it := el.Value.(*item)
		it.val = buf
		it.exp = time.Now().Add(ttl)
		l.ll.MoveToFront(el)
		return
	}
	el := l.ll.PushFront(&item{key: key, val: buf, exp: time.Now().Add(ttl)})
	l.m[key] = el
	for l.ll.Len() > l.max {
		l.remove(l.ll.Back())
	}
}

func (l *lru) delete(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if el, ok := l.m[key]; ok {
		l.remove(el)
	}
}

func (l *lru) remove(el *list.Element) {
	l.ll.Remove(el)
	delete(l.m, el.Value.(*item).key)
}
