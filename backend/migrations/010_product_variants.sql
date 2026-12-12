CREATE TABLE product_variants (
    id bigserial PRIMARY KEY,
    product_id bigint NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    name text NOT NULL,
    image text NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX product_variants_product_name_lower_idx
    ON product_variants (product_id, lower(name));

-- Duplicate codes: keep the lowest id, other rows become its colors.
INSERT INTO product_variants (product_id, name, image)
SELECT
    keep.keeper,
    CASE
        WHEN trim(p.variant) <> '' THEN trim(p.variant)
        ELSE 'v' || p.id::text
    END,
    p.image
FROM products p
JOIN (
    SELECT lower(code) AS code_key, min(id) AS keeper
    FROM products
    WHERE code <> ''
    GROUP BY lower(code)
    HAVING count(*) > 1
) keep ON lower(p.code) = keep.code_key
WHERE p.id <> keep.keeper
  AND NOT EXISTS (
      SELECT 1 FROM product_variants v
      WHERE v.product_id = keep.keeper
        AND lower(v.name) = lower(
            CASE
                WHEN trim(p.variant) <> '' THEN trim(p.variant)
                ELSE 'v' || p.id::text
            END
        )
  );

-- Surviving products that already had a color name keep it as a color row.
INSERT INTO product_variants (product_id, name, image)
SELECT p.id, trim(p.variant), p.image
FROM products p
WHERE trim(p.variant) <> ''
  AND NOT EXISTS (
      SELECT 1
      FROM (
          SELECT lower(code) AS code_key, min(id) AS keeper
          FROM products
          WHERE code <> ''
          GROUP BY lower(code)
          HAVING count(*) > 1
      ) keep
      WHERE lower(p.code) = keep.code_key AND p.id <> keep.keeper
  )
  AND NOT EXISTS (
      SELECT 1 FROM product_variants v
      WHERE v.product_id = p.id AND lower(v.name) = lower(trim(p.variant))
  );

DELETE FROM products p
USING (
    SELECT lower(code) AS code_key, min(id) AS keeper
    FROM products
    WHERE code <> ''
    GROUP BY lower(code)
    HAVING count(*) > 1
) keep
WHERE lower(p.code) = keep.code_key AND p.id <> keep.keeper;

ALTER TABLE products DROP COLUMN variant;

DROP INDEX IF EXISTS products_code_variant_lower_idx;

CREATE UNIQUE INDEX products_code_lower_idx ON products (lower(code)) WHERE code <> '';
