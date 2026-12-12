package config

import (
	"fmt"
	"os"
)

type Config struct {
	DatabaseURL   string
	Port          string
	AdminPassword string
	ImagesDir     string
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
		AdminPassword: os.Getenv("ADMIN_PASSWORD"),
		ImagesDir:     dir,
	}, nil
}
