package handler

import (
	"net/http"
	"os"
	"path/filepath"
	"regexp"
)

var imageName = regexp.MustCompile(`^[cv]?[1-9][0-9]*\.(jpg|png|webp)$`)

type Images struct {
	dir string
}

func NewImages(dir string) *Images {
	return &Images{dir: dir}
}

func (h *Images) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /imagenes/{name}", h.get)
}

func (h *Images) get(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !imageName.MatchString(name) {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return
	}
	f, err := os.Open(filepath.Join(h.dir, name))
	if err != nil {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "public, max-age=86400")
	http.ServeContent(w, r, name, info.ModTime(), f)
}
