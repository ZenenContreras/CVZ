package docs

import (
	"strings"
	"testing"
)

// Cada patrón que registran los handlers debe aparecer en openapi.yaml.
// Si agregas una ruta, documéntala aquí y en la spec.
var registered = []struct {
	method string
	path   string
}{
	{"get", "/health"},
	{"get", "/api/categories"},
	{"get", "/api/categories/{slug}"},
	{"get", "/api/products"},
	{"get", "/api/products/ids"},
	{"get", "/api/products/{slug}"},
	{"post", "/api/whatsapp-order"},
	{"post", "/api/visit"},
	{"post", "/api/cart"},
	{"post", "/api/admin/login"},
	{"get", "/imagenes/{name}"},
	{"get", "/api/admin/products"},
	{"post", "/api/admin/products"},
	{"get", "/api/admin/products/{id}"},
	{"patch", "/api/admin/products/{id}"},
	{"delete", "/api/admin/products/{id}"},
	{"post", "/api/admin/products/{id}/image"},
	{"post", "/api/admin/products/{id}/variants"},
	{"patch", "/api/admin/products/{id}/variants/{variantID}"},
	{"post", "/api/admin/products/{id}/variants/{variantID}/image"},
	{"delete", "/api/admin/products/{id}/variants/{variantID}"},
	{"post", "/api/admin/categories"},
	{"patch", "/api/admin/categories/{id}"},
	{"delete", "/api/admin/categories/{id}"},
	{"post", "/api/admin/categories/{id}/image"},
	{"post", "/api/admin/categories/{id}/move"},
	{"get", "/api/admin/stats"},
	{"get", "/api/admin/audit"},
	{"get", "/api/admin/staff"},
	{"post", "/api/admin/staff"},
	{"patch", "/api/admin/staff/{id}"},
	{"delete", "/api/admin/staff/{id}"},
}

func TestSpecCoversRegisteredRoutes(t *testing.T) {
	spec := string(Spec)
	if !strings.Contains(spec, "openapi:") {
		t.Fatal("openapi.yaml vacío o sin embeber")
	}
	for _, route := range registered {
		pathKey := "  " + route.path + ":"
		if !strings.Contains(spec, pathKey) {
			t.Errorf("falta el path %s en openapi.yaml", route.path)
		}
		// Tras el path, el método debe figurar (indentado bajo paths).
		idx := strings.Index(spec, pathKey)
		rest := spec[idx:]
		end := strings.Index(rest[len(pathKey):], "\n  /")
		block := rest
		if end >= 0 {
			block = rest[:len(pathKey)+end]
		}
		methodLine := "\n    " + route.method + ":"
		if !strings.Contains(block, methodLine) {
			t.Fatalf("falta %s %s en openapi.yaml", strings.ToUpper(route.method), route.path)
		}
	}
}
