package handler

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Catalog struct {
	svc *service.Catalog
}

func NewCatalog(svc *service.Catalog) *Catalog {
	return &Catalog{svc: svc}
}

func (h *Catalog) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/categories", h.listCategories)
	mux.HandleFunc("GET /api/categories/{slug}", h.getCategory)
	mux.HandleFunc("GET /api/products", h.listProducts)
	mux.HandleFunc("GET /api/products/ids", h.listProductsByIDs)
	mux.HandleFunc("GET /api/products/{slug}", h.getProduct)
}

func (h *Catalog) listCategories(w http.ResponseWriter, r *http.Request) {
	cats, err := h.svc.Categories(r.Context())
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, cats)
}

func (h *Catalog) getCategory(w http.ResponseWriter, r *http.Request) {
	cat, err := h.svc.Category(r.Context(), r.PathValue("slug"))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, cat)
}

func (h *Catalog) listProducts(w http.ResponseWriter, r *http.Request) {
	minPrice, ok := optionalPrice(w, r, "min_price")
	if !ok {
		return
	}
	maxPrice, ok := optionalPrice(w, r, "max_price")
	if !ok {
		return
	}
	page, err := h.svc.Products(
		r.Context(),
		r.URL.Query().Get("category"),
		r.URL.Query().Get("q"),
		r.URL.Query().Get("brand"),
		minPrice,
		maxPrice,
		queryInt(r, "page", 1),
		queryInt(r, "page_size", 24),
	)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, page)
}

func (h *Catalog) getProduct(w http.ResponseWriter, r *http.Request) {
	product, err := h.svc.Product(r.Context(), r.PathValue("slug"))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, product)
}

func (h *Catalog) listProductsByIDs(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ProductsByIDs(r.Context(), r.URL.Query().Get("ids"))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func Health(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := pool.Ping(r.Context()); err != nil {
			writeError(w, http.StatusServiceUnavailable, "La base de datos no está disponible.")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	}
}

func queryInt(r *http.Request, key string, fallback int) int {
	raw := r.URL.Query().Get(key)
	if raw == "" {
		return fallback
	}
	n, err := strconv.Atoi(raw)
	if err != nil {
		return fallback
	}
	return n
}

func optionalPrice(w http.ResponseWriter, r *http.Request, key string) (*int64, bool) {
	raw := strings.TrimSpace(r.URL.Query().Get(key))
	if raw == "" {
		return nil, true
	}
	n, err := strconv.ParseInt(raw, 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "El precio no es válido.")
		return nil, false
	}
	return &n, true
}

func fail(w http.ResponseWriter, r *http.Request, err error) {
	status, msg := errorResponse(err)
	if status >= 500 {
		log.Printf("%s %s: %v", r.Method, r.URL.Path, err)
	}
	writeError(w, status, msg)
}

func errorResponse(err error) (int, string) {
	var status *model.StatusError
	if errors.As(err, &status) {
		return status.Status, status.Msg
	}
	if errors.Is(err, model.ErrNotFound) {
		return http.StatusNotFound, "No encontrado."
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505":
			return http.StatusConflict, "Ese nombre ya está usado."
		case "23503":
			return http.StatusConflict, "No se puede completar porque otro registro todavía lo usa."
		case "23502", "23514":
			return http.StatusBadRequest, "Los datos no cumplen las reglas del catálogo."
		}
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return http.StatusGatewayTimeout, "La base de datos no respondió."
	}
	return http.StatusInternalServerError, "Error interno."
}

func bodyError(err error) (int, string) {
	var max *http.MaxBytesError
	if errors.As(err, &max) {
		return http.StatusRequestEntityTooLarge, "El cuerpo es demasiado grande."
	}
	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) {
		return http.StatusBadRequest, "Un campo tiene un tipo incorrecto."
	}
	if errors.Is(err, io.EOF) {
		return http.StatusBadRequest, "Falta el cuerpo."
	}
	return http.StatusBadRequest, "El cuerpo no es JSON válido."
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write json: %v", err)
	}
}
