package handler

import (
	"net/http"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/auth"
)

func (h *Admin) login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if !decode(w, r, &body) {
		return
	}
	token, err := h.panel.Login(r.Context(), body.Username, body.Password)
	if err != nil {
		fail(w, r, err)
		return
	}
	actor, err := auth.Parse(token, h.password, time.Now())
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"token":    token,
		"username": actor.Username,
		"role":     actor.Role,
	})
}

func (h *Admin) visit(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Visitor string `json:"visitor"`
	}
	if !decode(w, r, &body) {
		return
	}
	if err := h.panel.Visit(r.Context(), body.Visitor); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) cart(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Visitor string `json:"visitor"`
		Items   int    `json:"items"`
		Total   int64  `json:"total"`
	}
	if !decode(w, r, &body) {
		return
	}
	if err := h.panel.Cart(r.Context(), body.Visitor, body.Items, body.Total); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) stats(w http.ResponseWriter, r *http.Request) {
	stats, err := h.panel.Stats(r.Context())
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, stats)
}

func (h *Admin) audit(w http.ResponseWriter, r *http.Request) {
	page, err := h.panel.Audit(r.Context(), queryInt(r, "page", 1))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, page)
}

func (h *Admin) listStaff(w http.ResponseWriter, r *http.Request) {
	items, err := h.panel.Staff(r.Context())
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Admin) createStaff(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if !decode(w, r, &body) {
		return
	}
	saved, err := h.panel.CreateStaff(r.Context(), body.Username, body.Password)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, saved)
}

func (h *Admin) updateStaff(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var body struct {
		Password string `json:"password"`
	}
	if !decode(w, r, &body) {
		return
	}
	if err := h.panel.UpdateStaffPassword(r.Context(), id, body.Password); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Admin) deleteStaff(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.panel.DeleteStaff(r.Context(), id); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
