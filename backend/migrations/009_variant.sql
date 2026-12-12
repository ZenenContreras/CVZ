ALTER TABLE products
    ADD COLUMN variant text NOT NULL DEFAULT '';

DROP INDEX IF EXISTS products_code_lower_idx;

CREATE UNIQUE INDEX products_code_variant_lower_idx
    ON products (lower(code), lower(variant))
    WHERE code <> '';
