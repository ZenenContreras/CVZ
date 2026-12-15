package cache

import (
	"context"
	"log"
	"time"

	"github.com/redis/go-redis/v9"
)

const redisTimeout = 80 * time.Millisecond

type redisStore struct {
	rdb *redis.Client
}

type redisSub struct {
	rdb *redis.Client
}

func Open(raw string) (*Cache, error) {
	if raw == "" {
		return New(nil), nil
	}
	opt, err := redis.ParseURL(raw)
	if err != nil {
		return nil, err
	}
	opt.ReadTimeout = redisTimeout
	opt.WriteTimeout = redisTimeout
	opt.DialTimeout = redisTimeout
	opt.MaxRetries = 0
	cmd := redis.NewClient(opt)
	subOpt := *opt
	// El pub/sub se queda esperando. Un ReadTimeout de 80 ms cortaría el canal en cada silencio.
	subOpt.ReadTimeout = 0
	sub := redis.NewClient(&subOpt)
	c := New(&redisStore{rdb: cmd})
	c.sub = &redisSub{rdb: sub}
	return c, nil
}

func (c *Cache) Ping(ctx context.Context) error {
	rs, ok := c.store.(*redisStore)
	if !ok || rs.rdb == nil {
		return nil
	}
	return rs.rdb.Ping(ctx).Err()
}

func short(ctx context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(ctx, redisTimeout)
}

func (r *redisStore) Get(ctx context.Context, key string) (string, bool, error) {
	ctx, cancel := short(ctx)
	defer cancel()
	val, err := r.rdb.Get(ctx, key).Result()
	if err == redis.Nil {
		return "", false, nil
	}
	if err != nil {
		return "", false, err
	}
	return val, true, nil
}

func (r *redisStore) Set(ctx context.Context, key, val string, ttl time.Duration) error {
	ctx, cancel := short(ctx)
	defer cancel()
	return r.rdb.Set(ctx, key, val, ttl).Err()
}

func (r *redisStore) SetNX(ctx context.Context, key, val string) (bool, error) {
	ctx, cancel := short(ctx)
	defer cancel()
	return r.rdb.SetNX(ctx, key, val, 0).Result()
}

func (r *redisStore) Apply(ctx context.Context, del, incr []string) error {
	if len(del) == 0 && len(incr) == 0 {
		return nil
	}
	ctx, cancel := short(ctx)
	defer cancel()
	_, err := r.rdb.Pipelined(ctx, func(p redis.Pipeliner) error {
		if len(del) > 0 {
			p.Del(ctx, del...)
		}
		for _, key := range incr {
			p.Incr(ctx, key)
		}
		return nil
	})
	return err
}

func (r *redisStore) Publish(ctx context.Context, payload string) error {
	ctx, cancel := short(ctx)
	defer cancel()
	return r.rdb.Publish(ctx, Channel, payload).Err()
}

func (s *redisSub) listen(ctx context.Context, on func(string)) {
	pubsub := s.rdb.Subscribe(ctx, Channel)
	defer pubsub.Close()
	if _, err := pubsub.Receive(ctx); err != nil {
		log.Printf("cache subscribe: %v", err)
		return
	}
	for ctx.Err() == nil {
		msg, err := pubsub.ReceiveMessage(ctx)
		if err != nil {
			if ctx.Err() == nil {
				log.Printf("cache subscribe: %v", err)
			}
			return
		}
		on(msg.Payload)
	}
}
