FROM golang:1.22-alpine AS build
WORKDIR /src
RUN apk add --no-cache gcc musl-dev pkgconfig libwebp-dev
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=1 go build -o /api ./cmd/api \
	&& CGO_ENABLED=1 go build -o /migrate-images ./cmd/migrate-images

FROM alpine:3.20
RUN apk add --no-cache ca-certificates libwebp \
	&& mkdir -p /data/imagenes \
	&& chown nobody:nobody /data/imagenes
COPY --from=build /api /api
COPY --from=build /migrate-images /migrate-images
USER nobody
ENV IMAGES_DIR=/data/imagenes
EXPOSE 8080
ENTRYPOINT ["/api"]
