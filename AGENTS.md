# CVZ

Catálogo de Cacharrería y Variedades Zuluaga.

## Ponytail

Antes de escribir, corregir, revisar o elegir una dependencia, carga y sigue [.cursor/skills/ponytail/SKILL.md](.cursor/skills/ponytail/SKILL.md). Nivel por defecto: full. Sigue activo hasta que el usuario diga "stop ponytail" o "normal mode". Solo cambia el nivel si lo pide: lite, full, ultra u off.

## Siempre

- Frontend: Next.js, TypeScript, Tailwind, App Router. Textos de la tienda en español. `lang="es"`. El fetch al API va en el servidor, con `API_URL`. No uses `NEXT_PUBLIC_` para esa URL. `cacheComponents` está activo: el fetch va dentro de `<Suspense>`, si no el build no cierra el shell estático. Antes de tocar el frontend, lee `frontend/node_modules/next/dist/docs/` de esta versión.
- Backend: Go, `net/http` ServeMux, `pgxpool`. Capas `handler` → `service` → `repository` → `model`. El SQL vive en el repositorio. Parámetros de pgx. No armes SQL concatenando entrada. El contrato del API es [backend/docs/openapi.yaml](backend/docs/openapi.yaml): si cambias una ruta, actualiza la spec (y el test de cobertura en `backend/docs`).
- Postgres. Precios enteros en COP, sin centavos. Categorías con `parent_id`. Listar una categoría incluye los productos de sus subcategorías. Al guardar, el producto exige subcategoría; la marca es opcional.
- Migraciones en `backend/migrations`, en orden, registradas en `schema_migrations`. La semilla no debe borrar ni reescribir filas existentes.
- Para correr todo: `docker compose up --build`.
- No agregues carrito, pagos, usuarios, admin, CORS ni una librería nueva por unas pocas líneas, salvo que lo pidan.
- Un atajo con límite conocido lleva el comentario `shortcut: <límite>, <cuándo cambiarlo>`.

## Atajo vigente

La paginación de productos usa `OFFSET`. Si una categoría pasa de decenas de miles de filas, pasar a keyset con el último `id`.

## Carrito y variaciones

En la ficha, el clic de variación es estado local (`ProductBuy`), no `router`. `/p/{slug}/{variacion}` solo para enlace directo. Un producto sin variación agrega el mínimo desde la tarjeta y desde la ficha. Con variaciones se puede mezclar desde 1; el mínimo se valida en el pedido al armar WhatsApp, agrupando por `code`. `setQty` no fuerza el mínimo.
