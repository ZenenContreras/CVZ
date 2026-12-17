ALTER TABLE products ADD COLUMN brand text NOT NULL DEFAULT '';

UPDATE products AS p
SET brand = b.name
FROM brands AS b
WHERE b.id = p.brand_id;

ALTER TABLE products DROP COLUMN brand_id;

DROP TABLE brands;
