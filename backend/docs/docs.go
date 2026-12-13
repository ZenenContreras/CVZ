package docs

import (
	"bytes"
	_ "embed"
	"net/http"
	"time"

	"github.com/swaggest/swgui/v5emb"
)

//go:embed openapi.yaml
var Spec []byte

const SpecPath = "/openapi.yaml"
const UIPath = "/docs/"

// Register sirve la spec y Swagger UI.
func Register(mux *http.ServeMux) {
	mux.HandleFunc("GET "+SpecPath, serveSpec)
	mux.Handle(UIPath, v5emb.New("CVZ API", SpecPath, UIPath))
}

func serveSpec(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/yaml; charset=utf-8")
	http.ServeContent(w, r, "openapi.yaml", time.Time{}, bytes.NewReader(Spec))
}
