# Arquitectura

Next pinta el catálogo. Go responde JSON. Postgres guarda categorías y productos. Redis y un LRU en el proceso cachean las lecturas públicas. Las fotos viven en un volumen, no en la base.

```mermaid
flowchart LR
  navegador[Navegador]
  next[Next]
  api[API Go]
  l1[L1 LRU]
  l2[(Redis)]
  pg[(Postgres pgdata)]
  fotos[Volumen imagenes]
  navegador --> next
  next -->|JSON con API_URL| api
  next -->|/imagenes proxy| api
  api --> l1
  l1 -->|miss| l2
  l2 -->|miss| pg
  api -->|pedido WhatsApp| pg
  api --> fotos
```

`docker compose down` no borra `pgdata` ni `imagenes`. `docker compose down -v` sí.

## Fotos

Al subir, el API recorta al centro a cuadrado, baja a 1200×1200 si es más grande y guarda WebP (calidad 80) en el volumen `imagenes`, montado en `/data/imagenes`. Postgres solo guarda la ruta (`/imagenes/10.webp`, `v1.webp`, `c3.webp`). jpg y png viejos se siguen sirviendo hasta migrarlos:

```
docker compose run --rm --entrypoint /migrate-images api
```

Un dump de Postgres sin este volumen deja el catálogo sin fotos. Respaldo del volumen, junto al dump:

```
docker run --rm -v cvz_imagenes:/data -v "$PWD":/backup alpine tar czf /backup/imagenes.tgz /data
```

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

`min_qty` y los precios por tramo (`price_6`, `price_12`) viven en el producto. En el pedido, las líneas del mismo `code` suman juntas para el mínimo y para el tramo. Un producto sin variación agrega el mínimo desde la tarjeta y desde la ficha. Con variaciones se puede mezclar desde 1. Cambiar cantidad en el carrito no fuerza el mínimo: WhatsApp queda bloqueado hasta cumplirlo, con aviso en rojo solo si falta.

El admin (`/admin`) edita categorías, productos y variaciones.

## Backend

```
cmd/api                         arma el pool, migra y registra rutas
docs/openapi.yaml               contrato OpenAPI 3; UI en GET /docs/
docs/docs.go                    embebe la spec; GET /openapi.yaml
internal/cache                  L1 LRU, Redis, singleflight e invalidación
internal/handler                HTTP y JSON. No conoce SQL
internal/service                árbol de categorías, tamaño de página y pedido
internal/repository             pgx. Implementa la interfaz que declara service
internal/model                  structs del catálogo
migrations                      SQL embebido, aplicado al arrancar
```

Al agregar o cambiar una ruta HTTP, actualiza `docs/openapi.yaml` y la lista del test en `docs/coverage_test.go`.

## Tablas

`categories`: `parent_id` nulo es raíz. `slug` único.

`brands`: lista global, `slug` único. `products.brand_id` es opcional.

`products`: al guardar, `category_id` tiene que ser una subcategoría. Filas viejas pueden seguir sin ella. Precio en pesos enteros, `price_6` / `price_12` opcionales (tramos), `min_qty` (≥ 1), `available` si hay o no, `active` para ocultar sin borrar, `code` (texto del almacén, único si no está vacío), `variant_label` e `image` (ruta `/imagenes/{id}.webp`). El listado por `slug` usa un `WITH RECURSIVE` e incluye las subcategorías. `brand` filtra por slug de marca. `q` busca el código exacto y, si no, el nombre.

`product_variants`: `product_id`, `name` (único por producto sin importar mayúsculas), `image` opcional, `available`. Si hay variantes, la foto del listado puede salir de la primera con imagen.

Índices: `categories(parent_id)`, `products(category_id)` donde `active`, `products(brand_id)`, `lower(code)` donde el código no está vacío, y `(product_id, lower(name))` en variantes.

Página de 24, tope 100, con `OFFSET`. Con unos 3000 productos alcanza. Ese `OFFSET` se cambia por keyset si una categoría crece a decenas de miles. La búsqueda por nombre recorre las filas; un índice trigram entra cuando eso se ponga lento, no antes.

## Caché

Lectura pública: L1, después Redis, después una sola consulta si hay varias peticiones a la vez. El admin no se cachea. Búsqueda, marca y rango de precio tampoco: la grilla cacheada es la de inicio o la de una categoría, sin filtros. `GET /api/categories/{slug}` resuelve el slug en Postgres y cachea las hijas por id, así un cambio de slug no deja la lista vieja colgada. Los mínimos y máximos de precio de esa ficha salen siempre de Postgres.

Claves con prefijo `v1:`:

- `v1:categories:all` — L1 5 min, Redis 24 h.
- `v1:subcategories:cat:{id}` — L1 3 min, Redis 8 h.
- `v1:product:slug:{slug}` — L1 90 s, Redis 90 min. Un hueco queda 45 s en Redis y no entra al LRU.
- `v1:products:cat:{id}:v:{ver}:p:{page}:n:{pageSize}` — L1 45 s, Redis 15 min. El id `0` es el inicio.
- `v1:listver:cat:{id}` — solo Redis. Si no existe, queda en `1`.

El LRU cabe 1500 entradas. Redis tiene 80 ms de lectura y escritura, sin reintentos. Si no responde, la lectura sigue a Postgres. El `SET` de un valor real lleva un jitter de ±10 %.

```mermaid
sequenceDiagram
  participant API
  participant L1
  participant Redis
  participant DB as Postgres
  API->>L1: get
  alt hit
    L1-->>API: copia
  else miss
    API->>Redis: get
    alt hit
      Redis-->>API: valor
      API->>L1: set
    else miss
      API->>DB: una consulta compartida
      DB-->>API: fila
      API->>Redis: set
      API->>L1: set
    end
  end
```

Tras el commit, un pipeline de Redis hace `DEL` e `INCR`. Después se borra el LRU y se publica `cache:invalidate` para las otras instancias. El mismo proceso puede recibir sus claves: borrarlas otra vez no cambia nada. Si el slug del producto cambió, se borran el viejo y el nuevo.

```mermaid
sequenceDiagram
  participant Admin
  participant DB as Postgres
  participant Redis
  participant L1
  Admin->>DB: commit
  Admin->>Redis: pipeline DEL e INCR
  Admin->>L1: delete
  Admin->>Redis: PUBLISH cache:invalidate
```

El carrito sigue en el navegador. `POST /api/whatsapp-order` no pasa por la caché: una consulta `id = ANY(...)` trae precio, tramos y disponibilidad. Next reenvía ese POST para no abrir CORS.

