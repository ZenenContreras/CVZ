package config

import (
	"fmt"
	"os"
	"strings"
)

type Config struct {
	DatabaseURL   string
	Port          string
	AdminUser     string
	AdminPassword string
	ImagesDir     string
	RedisURL      string
}

func Load() (Config, error) {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		return Config{}, fmt.Errorf("DATABASE_URL is required")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	dir := os.Getenv("IMAGES_DIR")
	if dir == "" {
		dir = "data/imagenes"
	}
	return Config{
		DatabaseURL:   url,
		Port:          port,
		AdminUser:     os.Getenv("ADMIN_USER"),
		AdminPassword: os.Getenv("ADMIN_PASSWORD"),
		ImagesDir:     dir,
		RedisURL:      strings.TrimSpace(os.Getenv("REDIS_URL")),
	}, nil
}
