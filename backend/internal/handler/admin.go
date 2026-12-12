package handler

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
)

type Admin struct {
	svc      *service.Admin
	password string
}

func NewAdmin(svc *service.Admin, password string) *Admin {
	return &Admin{svc: svc, password: password}
}

func (h *Admin) Register(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/products", h.guard(http.HandlerFunc(h.listProducts)))
	mux.Handle("POST /api/admin/products", h.guard(http.HandlerFunc(h.createProduct)))
	mux.Handle("GET /api/admin/products/{id}", h.guard(http.HandlerFunc(h.getProduct)))
	mux.Handle("PATCH /api/admin/products/{id}", h.guard(http.HandlerFunc(h.updateProduct)))
	mux.Handle("POST /api/admin/products/{id}/image", h.guard(http.HandlerFunc(h.uploadImage)))
	mux.Handle("POST /api/admin/categories", h.guard(http.HandlerFunc(h.createCategory)))
	mux.Handle("PATCH /api/admin/categories/{id}", h.guard(http.HandlerFunc(h.updateCategory)))
	mux.Handle("DELETE /api/admin/categories/{id}", h.guard(http.HandlerFunc(h.deleteCategory)))
}

func (h *Admin) guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !h.allowed(r) {
			writeError(w, http.StatusUnauthorized, "No autorizado.")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (h *Admin) allowed(r *http.Request) bool {
	if h.password == "" {
		return false
	}
	got := r.Header.Get("Authorization")
	const prefix = "Bearer "
	if len(got) <= len(prefix) || got[:len(prefix)] != prefix {
		return false
	}
	token := got[len(prefix):]
	if len(token) != len(h.password) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(token), []byte(h.password)) == 1
}

func (h *Admin) listProducts(w http.ResponseWriter, r *http.Request) {
	page, err := h.svc.Products(
		r.Context(),
		r.URL.Query().Get("categoria"),
		r.URL.Query().Get("q"),
		queryInt(r, "page", 1),
		queryInt(r, "page_size", 24),
	)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, page)
}

func (h *Admin) getProduct(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	product, err := h.svc.Product(r.Context(), id)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, product)
}

func (h *Admin) createProduct(w http.ResponseWriter, r *http.Request) {
	var body model.Product
	if !decode(w, r, &body) {
		return
	}
	product, err := h.svc.CreateProduct(r.Context(), body)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, product)
}

func (h *Admin) updateProduct(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var body model.Product
	if !decode(w, r, &body) {
		return
	}
	body.ID = id
	product, err := h.svc.UpdateProduct(r.Context(), body)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, product)
}

func (h *Admin) createCategory(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name     string `json:"name"`
		ParentID *int64 `json:"parent_id"`
	}
	if !decode(w, r, &body) {
		return
	}
	category, err := h.svc.CreateCategory(r.Context(), body.Name, body.ParentID)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, category)
}

func (h *Admin) updateCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var body struct {
		Name     string `json:"name"`
		ParentID *int64 `json:"parent_id"`
	}
	if !decode(w, r, &body) {
		return
	}
	if err := h.svc.UpdateCategory(r.Context(), id, body.Name, body.ParentID); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) deleteCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.svc.DeleteCategory(r.Context(), id); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) uploadImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20+512)
	if err := r.ParseMultipartForm(2 << 20); err != nil {
		var max *http.MaxBytesError
		if errors.As(err, &max) {
			writeError(w, http.StatusRequestEntityTooLarge, "La imagen pesa más de 2 MB.")
			return
		}
		writeError(w, http.StatusBadRequest, "La imagen no llegó bien.")
		return
	}
	file, _, err := r.FormFile("image")
	if err != nil {
		writeError(w, http.StatusBadRequest, "Falta la imagen.")
		return
	}
	defer file.Close()
	path, err := h.svc.SaveImage(r.Context(), id, file)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"image": path})
}

func pathID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id < 1 {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return 0, false
	}
	return id, true
}

func decode(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		status, msg := bodyError(err)
		writeError(w, status, msg)
		return false
	}
	return true
}
