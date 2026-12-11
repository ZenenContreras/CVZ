# Arquitectura

Next pinta el catálogo. Go responde JSON. Postgres guarda categorías y productos.

```
navegador → Next (App Router) → handler → service → repository → Postgres
```

## Componentes

```
frontend/components/layout/Header.tsx       nombre de la tienda, vuelve al inicio
frontend/components/catalog/CategoryTree.tsx  categorías anidadas, enlace a /c/[slug]
frontend/components/catalog/ProductCard.tsx   nombre, precio COP, stock
frontend/components/catalog/ProductGrid.tsx   lista de fichas
frontend/components/catalog/Pagination.tsx    anterior / siguiente

frontend/app/page.tsx           árbol y primera página de productos
frontend/app/c/[slug]/page.tsx  hijas de esa categoría y sus productos
frontend/app/p/[slug]/page.tsx  ficha
frontend/lib/api.ts             fetch al API, solo en servidor
```

## Backend

```
cmd/api                         arma el pool, migra y registra rutas
internal/handler                HTTP y JSON. No conoce SQL
internal/service                árbol de categorías y tamaño de página
internal/repository             pgx. Implementa la interfaz que declara service
internal/model                  structs del catálogo
migrations                      SQL embebido, aplicado al arrancar
```

## Tablas

`categories`: `parent_id` nulo es raíz. `slug` único.

`products`: pertenecen a una categoría, precio en pesos enteros, `active` para ocultar sin borrar. El listado por `slug` usa un `WITH RECURSIVE` e incluye las subcategorías.

Índices: `categories(parent_id)` y `products(category_id)` donde `active`.

Página de 24, tope 100, con `OFFSET`. Ese `OFFSET` se cambia por keyset si una categoría crece a decenas de miles de productos.
