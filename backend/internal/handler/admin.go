package handler

import (
	"encoding/json"
	"errors"
	"mime/multipart"
	"net/http"
	"strconv"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/auth"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
)

type Admin struct {
	svc      *service.Admin
	panel    *service.Panel
	password string
}

func NewAdmin(svc *service.Admin, panel *service.Panel, password string) *Admin {
	return &Admin{svc: svc, panel: panel, password: password}
}

func (h *Admin) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/admin/login", h.login)
	mux.HandleFunc("POST /api/visit", h.visit)
	mux.HandleFunc("POST /api/cart", h.cart)
	mux.Handle("GET /api/admin/stats", h.owner(http.HandlerFunc(h.stats)))
	mux.Handle("GET /api/admin/audit", h.owner(http.HandlerFunc(h.audit)))
	mux.Handle("GET /api/admin/staff", h.owner(http.HandlerFunc(h.listStaff)))
	mux.Handle("POST /api/admin/staff", h.owner(http.HandlerFunc(h.createStaff)))
	mux.Handle("PATCH /api/admin/staff/{id}", h.owner(http.HandlerFunc(h.updateStaff)))
	mux.Handle("DELETE /api/admin/staff/{id}", h.owner(http.HandlerFunc(h.deleteStaff)))
	mux.Handle("GET /api/admin/products", h.guard(http.HandlerFunc(h.listProducts)))
	mux.Handle("POST /api/admin/products", h.guard(http.HandlerFunc(h.createProduct)))
	mux.Handle("GET /api/admin/products/{id}", h.guard(http.HandlerFunc(h.getProduct)))
	mux.Handle("PATCH /api/admin/products/{id}", h.guard(http.HandlerFunc(h.updateProduct)))
	mux.Handle("DELETE /api/admin/products/{id}", h.guard(http.HandlerFunc(h.deleteProduct)))
	mux.Handle("POST /api/admin/products/{id}/image", h.guard(http.HandlerFunc(h.uploadImage)))
	mux.Handle("POST /api/admin/products/{id}/variants", h.guard(http.HandlerFunc(h.createVariant)))
	mux.Handle("PATCH /api/admin/products/{id}/variants/{variantID}", h.guard(http.HandlerFunc(h.updateVariant)))
	mux.Handle("POST /api/admin/products/{id}/variants/{variantID}/image", h.guard(http.HandlerFunc(h.uploadVariantImage)))
	mux.Handle("DELETE /api/admin/products/{id}/variants/{variantID}", h.guard(http.HandlerFunc(h.deleteVariant)))
	mux.Handle("POST /api/admin/categories", h.guard(http.HandlerFunc(h.createCategory)))
	mux.Handle("PATCH /api/admin/categories/{id}", h.guard(http.HandlerFunc(h.updateCategory)))
	mux.Handle("DELETE /api/admin/categories/{id}", h.guard(http.HandlerFunc(h.deleteCategory)))
	mux.Handle("POST /api/admin/categories/{id}/image", h.owner(http.HandlerFunc(h.uploadCategoryImage)))
	mux.Handle("POST /api/admin/categories/{id}/move", h.owner(http.HandlerFunc(h.moveCategory)))
}

func (h *Admin) guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		actor, ok := h.actorOf(r)
		if !ok {
			writeError(w, http.StatusUnauthorized, "No autorizado.")
			return
		}
		next.ServeHTTP(w, r.WithContext(auth.WithActor(r.Context(), actor)))
	})
}

func (h *Admin) owner(next http.Handler) http.Handler {
	return h.guard(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		actor, ok := auth.From(r.Context())
		if !ok || actor.Role != auth.RoleOwner {
			writeError(w, http.StatusForbidden, "No autorizado.")
			return
		}
		next.ServeHTTP(w, r)
	}))
}

func (h *Admin) actorOf(r *http.Request) (auth.Actor, bool) {
	if h.password == "" {
		return auth.Actor{}, false
	}
	got := r.Header.Get("Authorization")
	const prefix = "Bearer "
	if len(got) <= len(prefix) || got[:len(prefix)] != prefix {
		return auth.Actor{}, false
	}
	actor, err := auth.Parse(got[len(prefix):], h.password, time.Now())
	if err != nil {
		return auth.Actor{}, false
	}
	return actor, true
}

func (h *Admin) isOwner(r *http.Request) bool {
	actor, ok := auth.From(r.Context())
	return ok && actor.Role == auth.RoleOwner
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
	var body struct {
		model.Product
		ClearImage bool `json:"clear_image"`
	}
	if !decode(w, r, &body) {
		return
	}
	body.ID = id
	product, err := h.svc.UpdateProduct(r.Context(), body.Product)
	if err != nil {
		fail(w, r, err)
		return
	}
	if body.ClearImage {
		if err := h.svc.ClearProductImage(r.Context(), id); err != nil {
			fail(w, r, err)
			return
		}
		product.Image = ""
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
	if !h.isOwner(r) && (body.ParentID == nil || *body.ParentID < 1) {
		writeError(w, http.StatusForbidden, "No autorizado.")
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
	cat, err := h.svc.Category(r.Context(), id)
	if err != nil {
		fail(w, r, err)
		return
	}
	if !h.isOwner(r) && (cat.ParentID == nil || body.ParentID == nil || *body.ParentID < 1) {
		writeError(w, http.StatusForbidden, "No autorizado.")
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
	cat, err := h.svc.Category(r.Context(), id)
	if err != nil {
		fail(w, r, err)
		return
	}
	if !h.isOwner(r) && cat.ParentID == nil {
		writeError(w, http.StatusForbidden, "No autorizado.")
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
	file, ok := readImageFile(w, r)
	if !ok {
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

func (h *Admin) uploadCategoryImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	file, ok := readImageFile(w, r)
	if !ok {
		return
	}
	defer file.Close()
	path, err := h.svc.SaveCategoryImage(r.Context(), id, file)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"image": path})
}

func (h *Admin) moveCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var body struct {
		Dir int `json:"dir"`
	}
	if !decode(w, r, &body) {
		return
	}
	if err := h.svc.MoveCategory(r.Context(), id, body.Dir); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) createVariant(w http.ResponseWriter, r *http.Request) {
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
		writeError(w, http.StatusBadRequest, "El formulario no llegó bien.")
		return
	}
	name := r.FormValue("name")
	variant, err := h.svc.CreateVariant(r.Context(), id, name)
	if err != nil {
		fail(w, r, err)
		return
	}
	file, _, err := r.FormFile("image")
	if err == nil {
		defer file.Close()
		path, imgErr := h.svc.SaveVariantImage(r.Context(), id, variant.ID, file)
		if imgErr != nil {
			_ = h.svc.DeleteVariant(r.Context(), id, variant.ID)
			fail(w, r, imgErr)
			return
		}
		variant.Image = path
	}
	writeJSON(w, http.StatusCreated, variant)
}

func (h *Admin) updateVariant(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	variantID, err := strconv.ParseInt(r.PathValue("variantID"), 10, 64)
	if err != nil || variantID < 1 {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return
	}
	var body struct {
		Name       string `json:"name"`
		Available  bool   `json:"available"`
		ClearImage bool   `json:"clear_image"`
	}
	if !decode(w, r, &body) {
		return
	}
	variant, err := h.svc.UpdateVariant(r.Context(), id, variantID, body.Name, body.Available)
	if err != nil {
		fail(w, r, err)
		return
	}
	if body.ClearImage {
		if err := h.svc.ClearVariantImage(r.Context(), id, variantID); err != nil {
			fail(w, r, err)
			return
		}
		variant.Image = ""
	}
	writeJSON(w, http.StatusOK, variant)
}

func (h *Admin) uploadVariantImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	variantID, err := strconv.ParseInt(r.PathValue("variantID"), 10, 64)
	if err != nil || variantID < 1 {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return
	}
	file, ok := readImageFile(w, r)
	if !ok {
		return
	}
	defer file.Close()
	path, err := h.svc.SaveVariantImage(r.Context(), id, variantID, file)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"image": path})
}

func (h *Admin) deleteProduct(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.svc.DeleteProduct(r.Context(), id); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) deleteVariant(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	variantID, err := strconv.ParseInt(r.PathValue("variantID"), 10, 64)
	if err != nil || variantID < 1 {
		writeError(w, http.StatusNotFound, "No encontrado.")
		return
	}
	if err := h.svc.DeleteVariant(r.Context(), id, variantID); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func readImageFile(w http.ResponseWriter, r *http.Request) (multipart.File, bool) {
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20+512)
	if err := r.ParseMultipartForm(2 << 20); err != nil {
		var max *http.MaxBytesError
		if errors.As(err, &max) {
			writeError(w, http.StatusRequestEntityTooLarge, "La imagen pesa más de 2 MB.")
			return nil, false
		}
		writeError(w, http.StatusBadRequest, "La imagen no llegó bien.")
		return nil, false
	}
	f, _, err := r.FormFile("image")
	if err != nil {
		writeError(w, http.StatusBadRequest, "Falta la imagen.")
		return nil, false
	}
	return f, true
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
