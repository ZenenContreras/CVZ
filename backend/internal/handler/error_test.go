package handler

import (
	"context"
	"errors"
	"io"
	"net/http"
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/jackc/pgx/v5/pgconn"
)

func TestErrorResponse(t *testing.T) {
	cases := []struct {
		err    error
		status int
		msg    string
	}{
		{&model.StatusError{Status: 409, Msg: "Esa categoría tiene productos."}, 409, "Esa categoría tiene productos."},
		{model.ErrNotFound, http.StatusNotFound, "No encontrado."},
		{&pgconn.PgError{Code: "23505"}, http.StatusConflict, "Ese nombre ya está usado."},
		{&pgconn.PgError{Code: "23503"}, http.StatusConflict, "No se puede completar porque otro registro todavía lo usa."},
		{&pgconn.PgError{Code: "23514"}, http.StatusBadRequest, "Los datos no cumplen las reglas del catálogo."},
		{context.DeadlineExceeded, http.StatusGatewayTimeout, "La base de datos no respondió."},
		{errors.New("boom"), http.StatusInternalServerError, "Error interno."},
	}
	for _, tc := range cases {
		status, msg := errorResponse(tc.err)
		if status != tc.status || msg != tc.msg {
			t.Fatalf("%v → %d %q", tc.err, status, msg)
		}
	}
}

func TestBodyError(t *testing.T) {
	status, msg := bodyError(io.EOF)
	if status != http.StatusBadRequest || msg != "Falta el cuerpo." {
		t.Fatalf("%d %q", status, msg)
	}
	status, msg = bodyError(&http.MaxBytesError{Limit: 10})
	if status != http.StatusRequestEntityTooLarge || msg != "El cuerpo es demasiado grande." {
		t.Fatalf("%d %q", status, msg)
	}
}
