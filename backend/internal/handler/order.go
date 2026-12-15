package handler

import (
	"errors"
	"net/http"

	"github.com/ZenenContreras/CVZ/backend/internal/service"
)

type Order struct {
	svc *service.Order
}

func NewOrder(svc *service.Order) *Order {
	return &Order{svc: svc}
}

func (h *Order) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/whatsapp-order", h.create)
}

func (h *Order) create(w http.ResponseWriter, r *http.Request) {
	var body service.OrderRequest
	if !decode(w, r, &body) {
		return
	}
	url, err := h.svc.Build(r.Context(), body)
	if err != nil {
		var disc *service.DiscrepancyError
		if errors.As(err, &disc) {
			writeJSON(w, http.StatusConflict, map[string]any{
				"error":         "El pedido cambió. Revisa los productos antes de abrir WhatsApp.",
				"discrepancies": disc.Discrepancies,
			})
			return
		}
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"url": url})
}
