package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/ZenenContreras/CVZ/backend/docs"
	"github.com/ZenenContreras/CVZ/backend/internal/cache"
	"github.com/ZenenContreras/CVZ/backend/internal/config"
	"github.com/ZenenContreras/CVZ/backend/internal/handler"
	"github.com/ZenenContreras/CVZ/backend/internal/migrate"
	"github.com/ZenenContreras/CVZ/backend/internal/repository"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("database: %v", err)
	}
	if err := migrate.Up(ctx, pool); err != nil {
		log.Fatalf("migrate: %v", err)
	}

	if err := os.MkdirAll(cfg.ImagesDir, 0o755); err != nil {
		log.Fatalf("images: %v", err)
	}
	catalogCache, err := cache.Open(cfg.RedisURL)
	if err != nil {
		log.Fatalf("redis: %v", err)
	}
	pingCtx, cancel := context.WithTimeout(ctx, 80*time.Millisecond)
	if err := catalogCache.Ping(pingCtx); err != nil {
		log.Printf("redis: %v", err)
	}
	cancel()
	catalogCache.Listen(ctx)

	repo := repository.NewCatalog(pool)
	adminSvc := service.NewAdmin(repo, cfg.ImagesDir, catalogCache)
	adminSvc.UseAudit(repo)
	orders := service.NewOrder(repo)
	orders.SaveWith(repo.SaveWhatsAppOrder)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", handler.Health(pool))
	handler.NewCatalog(service.NewCatalog(repo, catalogCache)).Register(mux)
	handler.NewAdmin(adminSvc, service.NewPanel(repo, cfg.AdminUser, cfg.AdminPassword), cfg.AdminPassword).Register(mux)
	handler.NewOrder(orders).Register(mux)
	handler.NewImages(cfg.ImagesDir).Register(mux)
	docs.Register(mux)
	if cfg.AdminPassword == "" {
		log.Print("ADMIN_PASSWORD is empty; admin writes are disabled")
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Printf("listening on :%s", cfg.Port)
	log.Fatal(srv.ListenAndServe())
}
