CREATE TABLE categories (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    parent_id bigint REFERENCES categories (id),
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    position integer NOT NULL DEFAULT 0
);

CREATE INDEX categories_parent_id_idx ON categories (parent_id);

CREATE TABLE products (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id bigint NOT NULL REFERENCES categories (id),
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    description text NOT NULL DEFAULT '',
    price bigint NOT NULL CHECK (price >= 0),
    stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX products_active_category_id_idx ON products (category_id) WHERE active;
