# Cacharrería y Variedades Zuluaga

Catálogo de la tienda. Next.js muestra categorías, subcategorías y productos. Go lee Postgres.

El navegador solo habla con Next. Next llama al API con `API_URL`.

## Correr

Hace falta Docker.

```bash
docker compose up --build
```

- Tienda: http://localhost:3000
- API: http://localhost:8080/health
- Swagger: http://localhost:8080/docs

La base queda en el volumen `pgdata`. Usuario, clave y base locales: `cvz`.

## Sin Docker

Postgres 16, Go 1.22 y Node 22.

```bash
createdb cvz
export DATABASE_URL=postgres://cvz:cvz@localhost:5432/cvz?sslmode=disable
cd backend && go run ./cmd/api

# otra terminal
cp frontend/.env.example frontend/.env
cd frontend && npm ci && npm run dev
```

Al arrancar, el API aplica [backend/migrations](backend/migrations). La semilla es pequeña y no pisa filas que ya existan (`ON CONFLICT DO NOTHING`).

## API

Contrato OpenAPI en [backend/docs/openapi.yaml](backend/docs/openapi.yaml). Con el API arriba: [http://localhost:8080/docs](http://localhost:8080/docs) (Swagger UI) y [http://localhost:8080/openapi.yaml](http://localhost:8080/openapi.yaml).

Los precios son enteros en pesos colombianos. El admin usa `Authorization: Bearer` con `ADMIN_PASSWORD`.

## Estructura

```
backend/     handler → service → repository → model, SQL en migrations/
frontend/    App Router: /, /c/[slug], /p/[slug], /p/[slug]/[variacion], /pedido, /admin
architecture/  mapa de componentes, tablas, variaciones y carrito
```

Las reglas para quien edite el repo están en [AGENTS.md](AGENTS.md).

## Fuera de este repo, por ahora

Pagos, usuarios de la tienda, búsqueda full-text y subida de fotos. El carrito vive en el navegador y el pedido sale por WhatsApp. El API no tiene CORS: no está pensado para llamarlo desde el navegador.
