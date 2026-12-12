ALTER TABLE products ADD COLUMN available boolean NOT NULL DEFAULT true;

UPDATE products SET available = stock > 0;

ALTER TABLE products DROP COLUMN stock;
