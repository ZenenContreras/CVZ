package main

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/repository"
)

func TestReadImageFallsBackToWebP(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "14.webp"), []byte("RIFF"), 0o644); err != nil {
		t.Fatal(err)
	}
	buf, err := readImage(dir, "14.jpg")
	if err != nil || string(buf) != "RIFF" {
		t.Fatalf("%q %v", buf, err)
	}
}

func TestRemoveUnusedKeepsSharedFile(t *testing.T) {
	dir := t.TempDir()
	shared := filepath.Join(dir, "14.jpg")
	if err := os.WriteFile(shared, []byte("jpg"), 0o644); err != nil {
		t.Fatal(err)
	}
	final := filepath.Join(dir, "14.webp")
	if err := os.WriteFile(final, []byte("webp"), 0o644); err != nil {
		t.Fatal(err)
	}
	rows := []repository.StoredImage{
		{Kind: "product", ID: 14, Path: "/imagenes/14.webp"},
		{Kind: "variant", ID: 2, Path: "/imagenes/14.jpg"},
	}
	removeUnused(dir, rows, "14.jpg", "14", final)
	if _, err := os.Stat(shared); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(final); err != nil {
		t.Fatal(err)
	}
}
