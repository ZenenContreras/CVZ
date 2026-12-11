package main

import (
	"context"
	"log"
	"net/http"
	"time"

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

	catalog := handler.NewCatalog(service.NewCatalog(repository.NewCatalog(pool)))
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", handler.Health(pool))
	catalog.Register(mux)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Printf("listening on :%s", cfg.Port)
	log.Fatal(srv.ListenAndServe())
}
