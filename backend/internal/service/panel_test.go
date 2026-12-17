package service

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/auth"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/jackc/pgx/v5/pgconn"
)

func TestDuplicateStaffRejected(t *testing.T) {
	store := &memStaff{}
	panel := NewPanel(store, "cvz", "secret")
	if _, err := panel.CreateStaff(context.Background(), "ana", "clave-larga"); err != nil {
		t.Fatal(err)
	}
	_, err := panel.CreateStaff(context.Background(), "ana", "otra-clave")
	var status *model.StatusError
	if !errors.As(err, &status) || status.Status != 409 {
		t.Fatalf("%v", err)
	}
	token, err := panel.Login(context.Background(), "ana", "clave-larga")
	if err != nil {
		t.Fatal(err)
	}
	actor, err := auth.Parse(token, "secret", time.Now())
	if err != nil || actor.Role != auth.RoleStaff || actor.Username != "ana" {
		t.Fatalf("%+v %v", actor, err)
	}
	if _, err := panel.Login(context.Background(), "cvz", "secret"); err != nil {
		t.Fatal(err)
	}
}

type memStaff struct {
	rows []StaffLogin
	next int64
}

func (m *memStaff) StaffByUsername(_ context.Context, username string) (StaffLogin, error) {
	for _, row := range m.rows {
		if row.Username == username {
			return row, nil
		}
	}
	return StaffLogin{}, model.ErrNotFound
}

func (m *memStaff) ListStaff(context.Context) ([]StaffAccount, error) { return nil, nil }
func (m *memStaff) InsertStaff(_ context.Context, username, hash string) (StaffAccount, error) {
	for _, row := range m.rows {
		if row.Username == username {
			return StaffAccount{}, &pgconn.PgError{Code: "23505"}
		}
	}
	m.next++
	m.rows = append(m.rows, StaffLogin{ID: m.next, Username: username, PasswordHash: hash})
	return StaffAccount{ID: m.next, Username: username}, nil
}
func (m *memStaff) UpdateStaffPassword(context.Context, int64, string) error { return nil }
func (m *memStaff) DeleteStaff(context.Context, int64) error                 { return nil }
func (m *memStaff) ListAudit(context.Context, int, int) ([]AuditEntry, int, error) {
	return nil, 0, nil
}
func (m *memStaff) RecordVisit(context.Context, string) error { return nil }
func (m *memStaff) UpsertCart(context.Context, string, int, int64) error {
	return nil
}
func (m *memStaff) Stats(context.Context) (Stats, error) { return Stats{}, nil }

func TestSavedOrderOmitsCustomer(t *testing.T) {
	store := &orderRows{rows: []model.Product{tint(1000, nil, nil)}}
	var saved SavedOrder
	svc := NewOrder(store)
	svc.SaveWith(func(_ context.Context, rec SavedOrder) error {
		saved = rec
		return nil
	})
	shown := int64(1000)
	_, err := svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana Secreta",
		Payment:      "cash",
		Fulfillment:  "delivery",
		Visitor:      "visitante-1",
		Delivery: &OrderDelivery{
			City: "Valledupar", Address: "Calle 9", Neighborhood: "Centro", Phone: "3009998877",
		},
		Lines: []OrderLine{{ProductID: 1, Quantity: 1, ShownPrice: &shown}},
	})
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(saved)
	if err != nil {
		t.Fatal(err)
	}
	blob := strings.ToLower(string(raw))
	if strings.Contains(blob, "ana") || strings.Contains(blob, "3009998877") || strings.Contains(blob, "calle") {
		t.Fatal(string(raw))
	}
	if saved.Total != 1000 || saved.Visitor != "visitante-1" || len(saved.Lines) != 1 || saved.Lines[0].Name != "Tinte" {
		t.Fatalf("%+v", saved)
	}
}
