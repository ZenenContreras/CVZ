ALTER TABLE products
    ADD COLUMN min_qty integer NOT NULL DEFAULT 1 CHECK (min_qty >= 1);
