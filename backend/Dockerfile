FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /api ./cmd/api

FROM alpine:3.20
RUN apk add --no-cache ca-certificates \
	&& mkdir -p /data/imagenes \
	&& chown nobody:nobody /data/imagenes
COPY --from=build /api /api
USER nobody
ENV IMAGES_DIR=/data/imagenes
EXPOSE 8080
ENTRYPOINT ["/api"]
