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
frontend/components/catalog/ProductCard.tsx   foto, código, Min N u, nombre, precio COP, agregar desde 1
frontend/components/catalog/ProductSearch.tsx búsqueda por código o nombre
frontend/components/catalog/ProductGrid.tsx   grilla de fichas
frontend/components/catalog/Pagination.tsx    anterior / siguiente
frontend/components/cart/ProductBuy.tsx       ficha: foto, variaciones en estado local, agregar
frontend/components/cart/CartProvider.tsx     carrito en localStorage y barra de pedido
frontend/components/cart/Pedido.tsx           recoger o domicilio, mínimos por referencia, WhatsApp
frontend/app/pedido/page.tsx                  monta Pedido

frontend/app/page.tsx                    fila de categorías y primera página de productos
frontend/app/c/[slug]/page.tsx           esa categoría, sus hijas y sus productos
frontend/app/p/[slug]/page.tsx           ficha
frontend/app/p/[slug]/[variacion]/page.tsx  enlace directo a una variación
frontend/lib/api.ts                      fetch al API, solo en servidor
frontend/lib/order.ts                    total, grupos por código, texto del pedido
```

## Variaciones y carrito

Un producto puede tener filas en `product_variants` (nombre, foto, `available`) y un `variant_label` (p. ej. Color). En la ficha, elegir variación solo cambia foto y opción en el cliente: no hace `router` ni recarga. La ruta `/p/{slug}/{variacion}` sirve para abrir el enlace directo o el del pedido.

`min_qty` y los precios por tramo (`price_6`, `price_12`) viven en el producto. En el pedido, las líneas del mismo `code` suman juntas para el mínimo y para el tramo. La tarjeta agrega desde 1; la ficha, si no hay varias variaciones para mezclar, arranca en el mínimo. Cambiar cantidad en el carrito no fuerza el mínimo: WhatsApp queda bloqueado hasta cumplirlo, con aviso en rojo solo si falta.

El admin (`/admin`) edita categorías, productos y variaciones.

## Backend

```
cmd/api                         arma el pool, migra y registra rutas
docs/openapi.yaml               contrato OpenAPI 3; UI en GET /docs/
docs/docs.go                    embebe la spec; GET /openapi.yaml
internal/handler                HTTP y JSON. No conoce SQL
internal/service                árbol de categorías y tamaño de página
internal/repository             pgx. Implementa la interfaz que declara service
internal/model                  structs del catálogo
migrations                      SQL embebido, aplicado al arrancar
```

Al agregar o cambiar una ruta HTTP, actualiza `docs/openapi.yaml` y la lista del test en `docs/coverage_test.go`.

## Tablas

`categories`: `parent_id` nulo es raíz. `slug` único.

`brands`: lista global, `slug` único. `products.brand_id` es opcional.

`products`: al guardar, `category_id` tiene que ser una subcategoría. Filas viejas pueden seguir sin ella. Precio en pesos enteros, `price_6` / `price_12` opcionales (tramos), `min_qty` (≥ 1), `available` si hay o no, `active` para ocultar sin borrar, `code` (texto del almacén, único si no está vacío), `variant_label` e `image` (ruta `/imagenes/{id}.jpg`). El listado por `slug` usa un `WITH RECURSIVE` e incluye las subcategorías. `brand` filtra por slug de marca. `q` busca el código exacto y, si no, el nombre.

`product_variants`: `product_id`, `name` (único por producto sin importar mayúsculas), `image` opcional, `available`. Si hay variantes, la foto del listado puede salir de la primera con imagen.

Índices: `categories(parent_id)`, `products(category_id)` donde `active`, `products(brand_id)`, `lower(code)` donde el código no está vacío, y `(product_id, lower(name))` en variantes.

Página de 24, tope 100, con `OFFSET`. Con unos 3000 productos alcanza. Ese `OFFSET` se cambia por keyset si una categoría crece a decenas de miles. La búsqueda por nombre recorre las filas; un índice trigram entra cuando eso se ponga lento, no antes. No hay Redis.
