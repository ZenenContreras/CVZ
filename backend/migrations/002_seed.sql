INSERT INTO categories (name, slug, position) VALUES
    ('Hogar', 'hogar', 1),
    ('Ferretería', 'ferreteria', 2),
    ('Aseo', 'aseo', 3),
    ('Papelería', 'papeleria', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO categories (parent_id, name, slug, position)
SELECT id, 'Cocina', 'cocina', 1 FROM categories WHERE slug = 'hogar'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO categories (parent_id, name, slug, position)
SELECT id, 'Limpieza', 'limpieza', 2 FROM categories WHERE slug = 'hogar'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO categories (parent_id, name, slug, position)
SELECT id, 'Herramientas', 'herramientas', 1 FROM categories WHERE slug = 'ferreteria'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Bombillo LED', 'bombillo-led', 'Bombillo de 9W para el hogar.', 4500, 40
FROM categories WHERE slug = 'hogar'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Olla a presión', 'olla-a-presion', 'Olla de aluminio, 6 litros.', 89000, 8
FROM categories WHERE slug = 'cocina'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Vaso de vidrio', 'vaso-de-vidrio', 'Vaso transparente, 250 ml.', 3500, 60
FROM categories WHERE slug = 'cocina'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Detergente en polvo', 'detergente-en-polvo', 'Bolsa de 1 kg para ropa.', 12500, 25
FROM categories WHERE slug = 'limpieza'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Escoba', 'escoba', 'Escoba de cerda dura.', 15000, 12
FROM categories WHERE slug = 'limpieza'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Martillo', 'martillo', 'Martillo de uña, mango de fibra.', 18900, 15
FROM categories WHERE slug = 'herramientas'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Destornillador', 'destornillador', 'Destornillador de estrella.', 9800, 20
FROM categories WHERE slug = 'herramientas'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Jabón de barra', 'jabon-de-barra', 'Jabón para aseo personal.', 3500, 50
FROM categories WHERE slug = 'aseo'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (category_id, name, slug, description, price, stock)
SELECT id, 'Cuaderno', 'cuaderno', 'Cuaderno rayado de 100 hojas.', 4200, 35
FROM categories WHERE slug = 'papeleria'
ON CONFLICT (slug) DO NOTHING;
