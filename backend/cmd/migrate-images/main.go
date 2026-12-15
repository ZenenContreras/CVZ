package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/ZenenContreras/CVZ/backend/internal/config"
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
	repo := repository.NewCatalog(pool)
	rows, err := repo.StoredImages(ctx)
	if err != nil {
		log.Fatal(err)
	}
	failed := 0
	for i := range rows {
		if err := migrateOne(ctx, repo, cfg.ImagesDir, rows, i); err != nil {
			log.Printf("%s %d: %v", rows[i].Kind, rows[i].ID, err)
			failed++
		}
	}
	log.Printf("listas %d, fallidas %d", len(rows)-failed, failed)
	if failed > 0 {
		os.Exit(1)
	}
}

func migrateOne(ctx context.Context, repo *repository.Catalog, dir string, rows []repository.StoredImage, i int) error {
	row := rows[i]
	stem, err := imageStem(row)
	if err != nil {
		return err
	}
	name := filepath.Base(row.Path)
	if name == "." || name == string(filepath.Separator) || strings.Contains(name, "..") {
		return fmt.Errorf("ruta inválida")
	}
	buf, err := readImage(dir, name)
	if err != nil {
		return err
	}
	out, ready, err := service.NormalizeImage(buf)
	if err != nil {
		return err
	}
	public := "/imagenes/" + stem + ".webp"
	if ready && row.Path == public {
		return nil
	}
	_, final, err := service.WriteWebP(dir, stem, out)
	if err != nil {
		return err
	}
	if row.Path != public {
		var setErr error
		switch row.Kind {
		case "product":
			setErr = repo.SetProductImage(ctx, row.ID, public)
		case "variant":
			setErr = repo.SetVariantImage(ctx, row.ID, public)
		case "category":
			setErr = repo.SetCategoryImage(ctx, row.ID, public)
		default:
			setErr = fmt.Errorf("tipo desconocido")
		}
		if setErr != nil {
			if filepath.Join(dir, name) != final {
				os.Remove(final)
			}
			return setErr
		}
	}
	rows[i].Path = public
	removeUnused(dir, rows, name, stem, final)
	return nil
}

func readImage(dir, name string) ([]byte, error) {
	buf, err := os.ReadFile(filepath.Join(dir, name))
	if err == nil || !os.IsNotExist(err) {
		return buf, err
	}
	ext := filepath.Ext(name)
	if ext == "" || ext == ".webp" {
		return nil, err
	}
	alt, err2 := os.ReadFile(filepath.Join(dir, strings.TrimSuffix(name, ext)+".webp"))
	if err2 != nil {
		return nil, err
	}
	return alt, nil
}

func removeUnused(dir string, rows []repository.StoredImage, name, stem, final string) {
	candidates := []string{name, stem + ".jpg", stem + ".png", stem + ".webp"}
	for _, base := range candidates {
		path := filepath.Join(dir, base)
		if path == final || referenced(rows, base) {
			continue
		}
		os.Remove(path)
	}
}

func referenced(rows []repository.StoredImage, base string) bool {
	for _, row := range rows {
		if filepath.Base(row.Path) == base {
			return true
		}
	}
	return false
}

func imageStem(row repository.StoredImage) (string, error) {
	if row.ID < 1 {
		return "", fmt.Errorf("id")
	}
	switch row.Kind {
	case "product":
		return strconv.FormatInt(row.ID, 10), nil
	case "variant":
		return "v" + strconv.FormatInt(row.ID, 10), nil
	case "category":
		return "c" + strconv.FormatInt(row.ID, 10), nil
	default:
		return "", fmt.Errorf("tipo desconocido")
	}
}
