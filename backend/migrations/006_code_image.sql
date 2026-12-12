ALTER TABLE products ADD COLUMN code text NOT NULL DEFAULT '';

ALTER TABLE products ADD COLUMN image text NOT NULL DEFAULT '';

CREATE UNIQUE INDEX products_code_lower_idx ON products (lower(code)) WHERE code <> '';
