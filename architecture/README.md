# Arquitectura

Next pinta el catálogo. Go responde JSON. Postgres guarda categorías y productos. Las fotos viven en un volumen, no en la base.

```mermaid
flowchart LR
  navegador[Navegador]
  next[Next]
  api[API Go]
  pg[(Postgres pgdata)]
  fotos[Volumen imagenes]
  navegador --> next
  next -->|JSON con API_URL| api
  next -->|/imagenes proxy| api
  api --> pg
  api --> fotos
```

`docker compose down` no borra `pgdata` ni `imagenes`. `docker compose down -v` sí.

## Componentes

```
frontend/components/layout/Header.tsx       sello y nombre, vuelve al inicio
frontend/components/catalog/CategoryRail.tsx  fila de categorías y, en una categoría, sus hijas
frontend/components/catalog/ProductCard.tsx   foto, código, nombre, precio COP, disponible o agotado, agregar
frontend/components/catalog/ProductSearch.tsx búsqueda por código o nombre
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

`products`: categoría opcional, precio en pesos enteros, `available` si hay o no, `active` para ocultar sin borrar, `code` (texto del almacén, único si no está vacío) e `image` (ruta `/imagenes/{id}.jpg`). El listado por `slug` usa un `WITH RECURSIVE` e incluye las subcategorías. `q` busca el código exacto y, si no, el nombre.

Índices: `categories(parent_id)`, `products(category_id)` donde `active`, y `lower(code)` donde el código no está vacío.

Página de 24, tope 100, con `OFFSET`. Con unos 3000 productos alcanza. Ese `OFFSET` se cambia por keyset si una categoría crece a decenas de miles. La búsqueda por nombre recorre las filas; un índice trigram entra cuando eso se ponga lento, no antes. No hay Redis.
