# Arquitectura

Next pinta el catálogo. Go responde JSON. Postgres guarda categorías y productos.

```
navegador → Next (App Router) → handler → service → repository → Postgres
```

## Componentes

```
frontend/components/layout/Header.tsx       sello y nombre, vuelve al inicio
frontend/components/catalog/CategoryRail.tsx  fila de categorías y, en una categoría, sus hijas
frontend/components/catalog/ProductCard.tsx   nombre, precio COP, disponible o agotado, agregar
frontend/components/catalog/ProductGrid.tsx   grilla de fichas
frontend/components/catalog/Pagination.tsx    anterior / siguiente
frontend/components/cart/CartProvider.tsx     carrito en localStorage y barra de pedido
frontend/app/pedido/page.tsx                  recoger o domicilio, abre WhatsApp

frontend/app/page.tsx           fila de categorías y primera página de productos
frontend/app/c/[slug]/page.tsx  esa categoría, sus hijas y sus productos
frontend/app/p/[slug]/page.tsx  ficha
frontend/lib/api.ts             fetch al API, solo en servidor
frontend/lib/order.ts           total y texto del pedido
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

`products`: pertenecen a una categoría, precio en pesos enteros, `available` si hay o no, `active` para ocultar sin borrar. El listado por `slug` usa un `WITH RECURSIVE` e incluye las subcategorías.

Índices: `categories(parent_id)` y `products(category_id)` donde `active`.

Página de 24, tope 100, con `OFFSET`. Ese `OFFSET` se cambia por keyset si una categoría crece a decenas de miles de productos.
