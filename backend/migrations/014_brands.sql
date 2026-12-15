CREATE TABLE brands (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> '')
);

ALTER TABLE products ADD COLUMN brand_id bigint REFERENCES brands (id);

CREATE INDEX products_brand_id_idx ON products (brand_id);
