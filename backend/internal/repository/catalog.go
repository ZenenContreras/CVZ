package repository

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var _ service.CatalogStore = (*Catalog)(nil)
var _ service.AdminStore = (*Catalog)(nil)
var _ service.OrderStore = (*Catalog)(nil)
var _ service.PanelStore = (*Catalog)(nil)
var _ service.AuditLog = (*Catalog)(nil)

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
	err := row.Scan(&c.ID, &c.ParentID, &c.Name, &c.Slug, &c.Image, &c.Position)
	c.Children = []model.Category{}
	return c, err
}

func (r *Catalog) ListCategories(ctx context.Context) ([]model.Category, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT c.id, c.parent_id, c.name, c.slug, c.image, c.position, COALESCE(n.n, 0)
		FROM categories c
		LEFT JOIN (
			SELECT category_id, count(*) AS n
			FROM products
			WHERE active
			GROUP BY category_id
		) n ON n.category_id = c.id
		ORDER BY c.position, c.id
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []model.Category{}
	for rows.Next() {
		var c model.Category
		if err := rows.Scan(&c.ID, &c.ParentID, &c.Name, &c.Slug, &c.Image, &c.Position, &c.ProductCount); err != nil {
			return nil, err
		}
		c.Children = []model.Category{}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *Catalog) CategoryBySlug(ctx context.Context, slug string) (model.Category, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, parent_id, name, slug, image, position
		FROM categories
		WHERE slug = $1
	`, slug)
	c, err := scanCategory(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Category{}, model.ErrNotFound
	}
	return c, err
}

func (r *Catalog) CategoryByID(ctx context.Context, id int64) (model.Category, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, parent_id, name, slug, image, position
		FROM categories
		WHERE id = $1
	`, id)
	c, err := scanCategory(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Category{}, model.ErrNotFound
	}
	return c, err
}

func (r *Catalog) ChildCategories(ctx context.Context, parentID int64) ([]model.Category, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, parent_id, name, slug, image, position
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

func (r *Catalog) ListProducts(ctx context.Context, categorySlug, query string, patterns []string, minPrice, maxPrice *int64, limit, offset int) ([]model.Product, int, error) {
	// shortcut: OFFSET pages get slow past tens of thousands of rows in one category; switch to keyset on the last id.
	// shortcut: unaccent+ILIKE recorre la categoría; con decenas de miles, índice trigram sobre unaccent(name) y unaccent(description).
	const match = `p.active
		AND ($1 = '' OR p.category_id IN (SELECT id FROM branch))
		AND ($2 = '' OR lower(p.code) = lower($2) OR NOT EXISTS (
			SELECT 1 FROM unnest($3::text[]) AS token(pattern)
			WHERE NOT (
				unaccent(p.code) ILIKE unaccent(token.pattern) ESCAPE '\'
				OR unaccent(p.name) ILIKE unaccent(token.pattern) ESCAPE '\'
				OR unaccent(p.description) ILIKE unaccent(token.pattern) ESCAPE '\'
			)
		))
		AND ($4::bigint IS NULL OR p.price >= $4)
		AND ($5::bigint IS NULL OR p.price <= $5)`
	var total int
	err := r.pool.QueryRow(ctx, `
		WITH RECURSIVE branch AS (
			SELECT id FROM categories WHERE slug = $1
			UNION ALL
			SELECT c.id FROM categories c JOIN branch b ON c.parent_id = b.id
		)
		SELECT count(*) FROM products p
		WHERE `+match, categorySlug, query, patterns, minPrice, maxPrice).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	rows, err := r.pool.Query(ctx, `
		WITH RECURSIVE branch AS (
			SELECT id FROM categories WHERE slug = $1
			UNION ALL
			SELECT c.id FROM categories c JOIN branch b ON c.parent_id = b.id
		)
		SELECT p.id, p.category_id, p.name, p.slug, p.description, p.price, p.price_6, p.price_12, p.available, p.active, p.code, p.variant_label,
			CASE
				WHEN p.image <> '' THEN p.image
				ELSE COALESCE((
					SELECT v.image FROM product_variants v
					WHERE v.product_id = p.id AND v.image <> ''
					ORDER BY v.id LIMIT 1
				), '')
			END,
			p.min_qty,
			EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id)
		FROM products p
		WHERE `+match+`
		ORDER BY ($2 <> '' AND lower(p.code) = lower($2)) DESC, p.id
		LIMIT $6 OFFSET $7
	`, categorySlug, query, patterns, minPrice, maxPrice, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	out := []model.Product{}
	for rows.Next() {
		p, err := scanListedProduct(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, p)
	}
	return out, total, rows.Err()
}

func (r *Catalog) ProductBySlug(ctx context.Context, slug string) (model.Product, error) {
	p, err := scanProduct(r.pool.QueryRow(ctx, `
		SELECT id, category_id, name, slug, description, price, price_6, price_12, available, active, code, variant_label, image, min_qty
		FROM products
		WHERE slug = $1 AND active
	`, slug))
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Product{}, model.ErrNotFound
	}
	return p, err
}

func scanProduct(row scanner) (model.Product, error) {
	var p model.Product
	err := row.Scan(&p.ID, &p.CategoryID, &p.Name, &p.Slug, &p.Description, &p.Price, &p.Price6, &p.Price12, &p.Available, &p.Active, &p.Code, &p.VariantLabel, &p.Image, &p.MinQty)
	return p, err
}

func scanListedProduct(row scanner) (model.Product, error) {
	var p model.Product
	err := row.Scan(&p.ID, &p.CategoryID, &p.Name, &p.Slug, &p.Description, &p.Price, &p.Price6, &p.Price12, &p.Available, &p.Active, &p.Code, &p.VariantLabel, &p.Image, &p.MinQty, &p.HasVariants)
	return p, err
}

func (r *Catalog) CountProductsInCategory(ctx context.Context, id int64) (int, error) {
	var n int
	err := r.pool.QueryRow(ctx, `SELECT count(*) FROM products WHERE category_id = $1`, id).Scan(&n)
	return n, err
}

func (r *Catalog) DeleteCategory(ctx context.Context, id int64) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM categories WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) InsertCategory(ctx context.Context, name, slug string, parentID *int64) (model.Category, error) {
	return scanCategory(r.pool.QueryRow(ctx, `
		INSERT INTO categories (name, slug, parent_id, position)
		VALUES ($1, $2, $3, (SELECT COALESCE(MAX(position), 0) + 1 FROM categories))
		RETURNING id, parent_id, name, slug, image, position
	`, name, slug, parentID))
}

func (r *Catalog) SetCategoryImage(ctx context.Context, id int64, path string) error {
	tag, err := r.pool.Exec(ctx, `UPDATE categories SET image = $2 WHERE id = $1`, id, path)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) SwapRootCategoryPosition(ctx context.Context, id int64, dir int) error {
	if dir != -1 && dir != 1 {
		return &model.StatusError{Status: 400, Msg: "El movimiento no es válido."}
	}
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var position int
	var parentID *int64
	err = tx.QueryRow(ctx, `
		SELECT position, parent_id FROM categories WHERE id = $1 FOR UPDATE
	`, id).Scan(&position, &parentID)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.ErrNotFound
	}
	if err != nil {
		return err
	}
	if parentID != nil {
		return &model.StatusError{Status: 400, Msg: "Solo se puede reordenar categorías raíz."}
	}

	var neighborID int64
	var neighborPos int
	if dir < 0 {
		err = tx.QueryRow(ctx, `
			SELECT id, position FROM categories
			WHERE parent_id IS NULL AND (position < $1 OR (position = $1 AND id < $2))
			ORDER BY position DESC, id DESC
			LIMIT 1
			FOR UPDATE
		`, position, id).Scan(&neighborID, &neighborPos)
	} else {
		err = tx.QueryRow(ctx, `
			SELECT id, position FROM categories
			WHERE parent_id IS NULL AND (position > $1 OR (position = $1 AND id > $2))
			ORDER BY position ASC, id ASC
			LIMIT 1
			FOR UPDATE
		`, position, id).Scan(&neighborID, &neighborPos)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `UPDATE categories SET position = $2 WHERE id = $1`, id, neighborPos); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE categories SET position = $2 WHERE id = $1`, neighborID, position); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *Catalog) UpdateCategory(ctx context.Context, id int64, name string, parentID *int64) error {
	tag, err := r.pool.Exec(ctx, `UPDATE categories SET name = $2, parent_id = $3 WHERE id = $1`, id, name, parentID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) InsertProduct(ctx context.Context, p model.Product) (model.Product, error) {
	return scanProduct(r.pool.QueryRow(ctx, `
		INSERT INTO products (category_id, name, slug, description, price, price_6, price_12, available, active, code, variant_label, min_qty)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
		RETURNING id, category_id, name, slug, description, price, price_6, price_12, available, active, code, variant_label, image, min_qty
	`, p.CategoryID, p.Name, p.Slug, p.Description, p.Price, p.Price6, p.Price12, p.Available, p.Active, p.Code, p.VariantLabel, p.MinQty))
}

func (r *Catalog) UpdateProduct(ctx context.Context, p model.Product) (model.Product, error) {
	out, err := scanProduct(r.pool.QueryRow(ctx, `
		UPDATE products
		SET category_id = $2, name = $3, description = $4, price = $5, price_6 = $6, price_12 = $7, available = $8, active = $9, code = $10, variant_label = $11, min_qty = $12
		WHERE id = $1
		RETURNING id, category_id, name, slug, description, price, price_6, price_12, available, active, code, variant_label, image, min_qty
	`, p.ID, p.CategoryID, p.Name, p.Description, p.Price, p.Price6, p.Price12, p.Available, p.Active, p.Code, p.VariantLabel, p.MinQty))
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Product{}, model.ErrNotFound
	}
	return out, err
}

func (r *Catalog) ProductByID(ctx context.Context, id int64) (model.Product, error) {
	p, err := scanProduct(r.pool.QueryRow(ctx, `
		SELECT id, category_id, name, slug, description, price, price_6, price_12, available, active, code, variant_label, image, min_qty
		FROM products
		WHERE id = $1
	`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Product{}, model.ErrNotFound
	}
	return p, err
}

func (r *Catalog) ListAdminProducts(ctx context.Context, mode string, categoryID int64, query string, patterns []string, limit, offset int) ([]model.Product, int, error) {
	// shortcut: OFFSET pages get slow past tens of thousands of rows in one category; switch to keyset on the last id.
	where := `
		WHERE CASE $1
			WHEN 'none' THEN category_id IS NULL
			WHEN 'one' THEN category_id = $2 OR category_id IN (SELECT id FROM categories WHERE parent_id = $2)
			ELSE true
		END
		AND ($3 = '' OR lower(code) = lower($3) OR NOT EXISTS (
			SELECT 1 FROM unnest($4::text[]) AS token(pattern)
			WHERE NOT (
				unaccent(code) ILIKE unaccent(token.pattern) ESCAPE '\'
				OR unaccent(name) ILIKE unaccent(token.pattern) ESCAPE '\'
			)
		))
	`
	var total int
	err := r.pool.QueryRow(ctx, `SELECT count(*) FROM products `+where, mode, categoryID, query, patterns).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	rows, err := r.pool.Query(ctx, `
		SELECT id, category_id, name, slug, description, price, price_6, price_12, available, active, code, variant_label, image, min_qty
		FROM products
	`+where+`
		ORDER BY ($3 <> '' AND lower(code) = lower($3)) DESC, id DESC
		LIMIT $5 OFFSET $6
	`, mode, categoryID, query, patterns, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	out := []model.Product{}
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, p)
	}
	return out, total, rows.Err()
}

func (r *Catalog) PriceBounds(ctx context.Context, categorySlug string) (min, max int64, err error) {
	err = r.pool.QueryRow(ctx, `
		WITH RECURSIVE branch AS (
			SELECT id FROM categories WHERE slug = $1
			UNION ALL
			SELECT c.id FROM categories c JOIN branch b ON c.parent_id = b.id
		)
		SELECT COALESCE(MIN(p.price), 0), COALESCE(MAX(p.price), 0)
		FROM products p
		WHERE p.active AND ($1 = '' OR p.category_id IN (SELECT id FROM branch))
	`, categorySlug).Scan(&min, &max)
	return min, max, err
}

func scanVariant(row scanner) (model.ProductVariant, error) {
	var v model.ProductVariant
	err := row.Scan(&v.ID, &v.Name, &v.Image, &v.Available)
	return v, err
}

func (r *Catalog) VariantsByProductID(ctx context.Context, productID int64) ([]model.ProductVariant, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, name, image, available
		FROM product_variants
		WHERE product_id = $1
		ORDER BY id
	`, productID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []model.ProductVariant{}
	for rows.Next() {
		v, err := scanVariant(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (r *Catalog) InsertVariant(ctx context.Context, productID int64, name string) (model.ProductVariant, error) {
	return scanVariant(r.pool.QueryRow(ctx, `
		INSERT INTO product_variants (product_id, name)
		VALUES ($1, $2)
		RETURNING id, name, image, available
	`, productID, name))
}

func (r *Catalog) VariantByID(ctx context.Context, productID, variantID int64) (model.ProductVariant, error) {
	v, err := scanVariant(r.pool.QueryRow(ctx, `
		SELECT id, name, image, available
		FROM product_variants
		WHERE id = $1 AND product_id = $2
	`, variantID, productID))
	if errors.Is(err, pgx.ErrNoRows) {
		return model.ProductVariant{}, model.ErrNotFound
	}
	return v, err
}

func (r *Catalog) UpdateVariant(ctx context.Context, productID, variantID int64, name string, available bool) (model.ProductVariant, error) {
	v, err := scanVariant(r.pool.QueryRow(ctx, `
		UPDATE product_variants
		SET name = $3, available = $4
		WHERE id = $1 AND product_id = $2
		RETURNING id, name, image, available
	`, variantID, productID, name, available))
	if errors.Is(err, pgx.ErrNoRows) {
		return model.ProductVariant{}, model.ErrNotFound
	}
	return v, err
}

func (r *Catalog) DeleteProduct(ctx context.Context, id int64) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM products WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) DeleteVariant(ctx context.Context, productID, variantID int64) error {
	tag, err := r.pool.Exec(ctx, `
		DELETE FROM product_variants WHERE id = $1 AND product_id = $2
	`, variantID, productID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) SetProductImage(ctx context.Context, id int64, path string) error {
	tag, err := r.pool.Exec(ctx, `UPDATE products SET image = $2 WHERE id = $1`, id, path)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) ProductsForOrder(ctx context.Context, ids []int64) ([]model.Product, error) {
	if len(ids) == 0 {
		return []model.Product{}, nil
	}
	rows, err := r.pool.Query(ctx, `
		SELECT p.id, p.category_id, p.name, p.slug, p.description, p.price, p.price_6, p.price_12,
			p.available, p.active, p.code, p.variant_label, p.image, p.min_qty,
			COALESCE((
				SELECT json_agg(json_build_object(
					'id', v.id, 'name', v.name, 'image', v.image, 'available', v.available
				) ORDER BY v.id)
				FROM product_variants v
				WHERE v.product_id = p.id
			), '[]'::json)::text
		FROM products p
		WHERE p.id = ANY($1) AND p.active
	`, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []model.Product{}
	for rows.Next() {
		var p model.Product
		var variants string
		if err := rows.Scan(&p.ID, &p.CategoryID, &p.Name, &p.Slug, &p.Description, &p.Price, &p.Price6, &p.Price12, &p.Available, &p.Active, &p.Code, &p.VariantLabel, &p.Image, &p.MinQty, &variants); err != nil {
			return nil, err
		}
		if err := json.Unmarshal([]byte(variants), &p.Variants); err != nil {
			return nil, err
		}
		if len(p.Variants) == 0 {
			p.Variants = nil
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

type StoredImage struct {
	Kind string
	ID   int64
	Path string
}

func (r *Catalog) StoredImages(ctx context.Context) ([]StoredImage, error) {
	queries := []struct {
		kind string
		sql  string
	}{
		{"product", `SELECT id, image FROM products WHERE image <> ''`},
		{"variant", `SELECT id, image FROM product_variants WHERE image <> ''`},
		{"category", `SELECT id, image FROM categories WHERE image <> ''`},
	}
	var out []StoredImage
	for _, q := range queries {
		rows, err := r.pool.Query(ctx, q.sql)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var row StoredImage
			row.Kind = q.kind
			if err := rows.Scan(&row.ID, &row.Path); err != nil {
				rows.Close()
				return nil, err
			}
			out = append(out, row)
		}
		if err := rows.Err(); err != nil {
			rows.Close()
			return nil, err
		}
		rows.Close()
	}
	if out == nil {
		out = []StoredImage{}
	}
	return out, nil
}

func (r *Catalog) SetVariantImage(ctx context.Context, variantID int64, path string) error {
	tag, err := r.pool.Exec(ctx, `UPDATE product_variants SET image = $2 WHERE id = $1`, variantID, path)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}
