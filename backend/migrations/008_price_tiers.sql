ALTER TABLE products
    ADD COLUMN price_6 bigint CHECK (price_6 IS NULL OR price_6 >= 0),
    ADD COLUMN price_12 bigint CHECK (price_12 IS NULL OR price_12 >= 0);
