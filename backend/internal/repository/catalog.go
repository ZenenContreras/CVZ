package repository

import (
	"context"
	"errors"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var _ service.CatalogStore = (*Catalog)(nil)

type Catalog struct {
	pool *pgxpool.Pool
}

func NewCatalog(pool *pgxpool.Pool) *Catalog {
	return &Catalog{pool: pool}
}

type scanner interface {
	Scan(dest ...any) error
}

func scanCategory(row scanner) (model.Category, error) {
	var c model.Category
	err := row.Scan(&c.ID, &c.ParentID, &c.Name, &c.Slug, &c.Position)
	c.Children = []model.Category{}
	return c, err
}

func (r *Catalog) ListCategories(ctx context.Context) ([]model.Category, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, parent_id, name, slug, position
		FROM categories
		ORDER BY position, id
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []model.Category{}
	for rows.Next() {
		c, err := scanCategory(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *Catalog) CategoryBySlug(ctx context.Context, slug string) (model.Category, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, parent_id, name, slug, position
		FROM categories
		WHERE slug = $1
	`, slug)
	c, err := scanCategory(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Category{}, model.ErrNotFound
	}
	return c, err
}

func (r *Catalog) ChildCategories(ctx context.Context, parentID int64) ([]model.Category, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, parent_id, name, slug, position
		FROM categories
		WHERE parent_id = $1
		ORDER BY position, id
	`, parentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []model.Category{}
	for rows.Next() {
		c, err := scanCategory(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *Catalog) ListProducts(ctx context.Context, categorySlug string, limit, offset int) ([]model.Product, int, error) {
	// shortcut: OFFSET pages get slow past tens of thousands of rows in one category; switch to keyset on the last id.
	var total int
	err := r.pool.QueryRow(ctx, `
		WITH RECURSIVE branch AS (
			SELECT id FROM categories WHERE slug = $1
			UNION ALL
			SELECT c.id FROM categories c JOIN branch b ON c.parent_id = b.id
		)
		SELECT count(*) FROM products p
		WHERE p.active AND ($1 = '' OR p.category_id IN (SELECT id FROM branch))
	`, categorySlug).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	rows, err := r.pool.Query(ctx, `
		WITH RECURSIVE branch AS (
			SELECT id FROM categories WHERE slug = $1
			UNION ALL
			SELECT c.id FROM categories c JOIN branch b ON c.parent_id = b.id
		)
		SELECT p.id, p.category_id, p.name, p.slug, p.description, p.price, p.stock
		FROM products p
		WHERE p.active AND ($1 = '' OR p.category_id IN (SELECT id FROM branch))
		ORDER BY p.id
		LIMIT $2 OFFSET $3
	`, categorySlug, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	out := []model.Product{}
	for rows.Next() {
		var p model.Product
		if err := rows.Scan(&p.ID, &p.CategoryID, &p.Name, &p.Slug, &p.Description, &p.Price, &p.Stock); err != nil {
			return nil, 0, err
		}
		out = append(out, p)
	}
	return out, total, rows.Err()
}

func (r *Catalog) ProductBySlug(ctx context.Context, slug string) (model.Product, error) {
	var p model.Product
	err := r.pool.QueryRow(ctx, `
		SELECT id, category_id, name, slug, description, price, stock
		FROM products
		WHERE slug = $1 AND active
	`, slug).Scan(&p.ID, &p.CategoryID, &p.Name, &p.Slug, &p.Description, &p.Price, &p.Stock)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Product{}, model.ErrNotFound
	}
	return p, err
}
