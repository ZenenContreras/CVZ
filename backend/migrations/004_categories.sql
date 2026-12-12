-- Quita la semilla de ejemplo. Corre una vez y no toca lo que un admin cree después.
DELETE FROM products
WHERE slug IN (
    'bombillo-led',
    'olla-a-presion',
    'vaso-de-vidrio',
    'detergente-en-polvo',
    'escoba',
    'martillo',
    'destornillador',
    'jabon-de-barra',
    'cuaderno'
)
OR category_id IN (
    SELECT id FROM categories
    WHERE slug IN ('cocina', 'limpieza', 'herramientas', 'hogar', 'aseo')
);

DELETE FROM categories WHERE slug IN ('cocina', 'limpieza', 'herramientas');

DELETE FROM categories WHERE slug IN ('hogar', 'aseo');

INSERT INTO categories (name, slug, position) VALUES
    ('Belleza', 'belleza', 1),
    ('Dulcería', 'dulceria', 2),
    ('Barbería', 'barberia', 3),
    ('Papelería', 'papeleria', 4),
    ('Peluches', 'peluches', 5),
    ('Plásticos', 'plasticos', 6),
    ('Ferretería', 'ferreteria', 7),
    ('Piñatería', 'pinateria', 8)
ON CONFLICT (slug) DO NOTHING;

UPDATE categories AS c
SET position = v.position
FROM (VALUES
    ('belleza', 1),
    ('dulceria', 2),
    ('barberia', 3),
    ('papeleria', 4),
    ('peluches', 5),
    ('plasticos', 6),
    ('ferreteria', 7),
    ('pinateria', 8)
) AS v(slug, position)
WHERE c.slug = v.slug;
