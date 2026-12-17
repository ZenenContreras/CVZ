package service

import (
	"context"
	"crypto/subtle"
	"errors"
	"log"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/ZenenContreras/CVZ/backend/internal/auth"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"golang.org/x/crypto/bcrypt"
)

type StaffLogin struct {
	ID           int64
	Username     string
	PasswordHash string
}

type StaffAccount struct {
	ID        int64     `json:"id"`
	Username  string    `json:"username"`
	CreatedAt time.Time `json:"created_at"`
}

type AuditEntry struct {
	ID        int64     `json:"id"`
	Actor     string    `json:"actor"`
	Role      string    `json:"role"`
	Action    string    `json:"action"`
	Entity    string    `json:"entity"`
	EntityID  int64     `json:"entity_id"`
	Label     string    `json:"label"`
	CreatedAt time.Time `json:"created_at"`
}

type AuditPage struct {
	Items    []AuditEntry `json:"items"`
	Total    int          `json:"total"`
	Page     int          `json:"page"`
	PageSize int          `json:"page_size"`
}

type TopProduct struct {
	Name  string `json:"name"`
	Qty   int    `json:"qty"`
	Total int64  `json:"total"`
}

type StatsWindow struct {
	Label             string       `json:"label"`
	Views             int          `json:"views"`
	Visitors          int          `json:"visitors"`
	Carts             int          `json:"carts"`
	CartsWithoutOrder int          `json:"carts_without_order"`
	Orders            int          `json:"orders"`
	OrdersTotal       int64        `json:"orders_total"`
	OrdersAverage     int64        `json:"orders_average"`
	Cash              int          `json:"cash"`
	Transfer          int          `json:"transfer"`
	Pickup            int          `json:"pickup"`
	Delivery          int          `json:"delivery"`
	TopProducts       []TopProduct `json:"top_products"`
}

type Stats struct {
	Windows []StatsWindow `json:"windows"`
}

type AuditRow struct {
	Actor    string
	Role     string
	Action   string
	Entity   string
	EntityID int64
	Label    string
}

type AuditLog interface {
	InsertAudit(ctx context.Context, row AuditRow) error
}

type PanelStore interface {
	StaffByUsername(ctx context.Context, username string) (StaffLogin, error)
	ListStaff(ctx context.Context) ([]StaffAccount, error)
	InsertStaff(ctx context.Context, username, hash string) (StaffAccount, error)
	UpdateStaffPassword(ctx context.Context, id int64, hash string) error
	DeleteStaff(ctx context.Context, id int64) error
	ListAudit(ctx context.Context, limit, offset int) ([]AuditEntry, int, error)
	RecordVisit(ctx context.Context, visitor string) error
	UpsertCart(ctx context.Context, visitor string, items int, total int64) error
	Stats(ctx context.Context) (Stats, error)
}

type Panel struct {
	store         PanelStore
	ownerUser     string
	ownerPassword string
}

func NewPanel(store PanelStore, ownerUser, ownerPassword string) *Panel {
	return &Panel{store: store, ownerUser: ownerUser, ownerPassword: ownerPassword}
}

func (s *Panel) Login(ctx context.Context, username, password string) (string, error) {
	if s.ownerPassword == "" {
		return "", badLogin()
	}
	username = strings.TrimSpace(username)
	if s.ownerUser != "" && sameText(username, s.ownerUser) {
		if sameText(password, s.ownerPassword) {
			return auth.Sign(s.ownerUser, auth.RoleOwner, s.ownerPassword, time.Now().Add(7*24*time.Hour))
		}
		return "", badLogin()
	}
	row, err := s.store.StaffByUsername(ctx, username)
	if errors.Is(err, model.ErrNotFound) {
		return "", badLogin()
	}
	if err != nil {
		return "", err
	}
	if len(password) == 0 || len(password) > 72 || bcrypt.CompareHashAndPassword([]byte(row.PasswordHash), []byte(password)) != nil {
		return "", badLogin()
	}
	return auth.Sign(row.Username, auth.RoleStaff, s.ownerPassword, time.Now().Add(7*24*time.Hour))
}

func (s *Panel) Staff(ctx context.Context) ([]StaffAccount, error) {
	items, err := s.store.ListStaff(ctx)
	if err != nil {
		return nil, err
	}
	if items == nil {
		items = []StaffAccount{}
	}
	return items, nil
}

func (s *Panel) CreateStaff(ctx context.Context, username, password string) (StaffAccount, error) {
	username, password, err := cleanAccount(username, password)
	if err != nil {
		return StaffAccount{}, err
	}
	if username == s.ownerUser {
		return StaffAccount{}, userTaken()
	}
	if _, err := s.store.StaffByUsername(ctx, username); err == nil {
		return StaffAccount{}, userTaken()
	} else if !errors.Is(err, model.ErrNotFound) {
		return StaffAccount{}, err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return StaffAccount{}, err
	}
	saved, err := s.store.InsertStaff(ctx, username, string(hash))
	if uniqueConstraint(err) != "" {
		return StaffAccount{}, userTaken()
	}
	return saved, err
}

func (s *Panel) UpdateStaffPassword(ctx context.Context, id int64, password string) error {
	if id < 1 {
		return model.ErrNotFound
	}
	if password == "" || len(password) > 72 {
		return &model.StatusError{Status: 400, Msg: "La contraseña es obligatoria y debe tener hasta 72 caracteres."}
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	return s.store.UpdateStaffPassword(ctx, id, string(hash))
}

func (s *Panel) DeleteStaff(ctx context.Context, id int64) error {
	if id < 1 {
		return model.ErrNotFound
	}
	return s.store.DeleteStaff(ctx, id)
}

func (s *Panel) Audit(ctx context.Context, page int) (AuditPage, error) {
	if page < 1 {
		page = 1
	}
	const pageSize = 50
	items, total, err := s.store.ListAudit(ctx, pageSize, (page-1)*pageSize)
	if err != nil {
		return AuditPage{}, err
	}
	if items == nil {
		items = []AuditEntry{}
	}
	return AuditPage{Items: items, Total: total, Page: page, PageSize: pageSize}, nil
}

func (s *Panel) Visit(ctx context.Context, visitor string) error {
	if !visitorOK(visitor) {
		return &model.StatusError{Status: 400, Msg: "La visita no es válida."}
	}
	return s.store.RecordVisit(ctx, visitor)
}

func (s *Panel) Cart(ctx context.Context, visitor string, items int, total int64) error {
	if !visitorOK(visitor) || items < 0 || items > 10000 || total < 0 {
		return &model.StatusError{Status: 400, Msg: "El carrito no es válido."}
	}
	return s.store.UpsertCart(ctx, visitor, items, total)
}

func (s *Panel) Stats(ctx context.Context) (Stats, error) {
	stats, err := s.store.Stats(ctx)
	if err != nil {
		return Stats{}, err
	}
	if stats.Windows == nil {
		stats.Windows = []StatsWindow{}
	}
	for i := range stats.Windows {
		if stats.Windows[i].TopProducts == nil {
			stats.Windows[i].TopProducts = []TopProduct{}
		}
	}
	return stats, nil
}

func (s *Admin) UseAudit(w AuditLog) {
	s.audit = w
}

func (s *Admin) note(ctx context.Context, action, entity string, id int64, label string) {
	if s.audit == nil {
		return
	}
	actor, ok := auth.From(ctx)
	if !ok {
		return
	}
	err := s.audit.InsertAudit(ctx, AuditRow{
		Actor:    actor.Username,
		Role:     actor.Role,
		Action:   action,
		Entity:   entity,
		EntityID: id,
		Label:    label,
	})
	if err != nil {
		log.Printf("audit: %v", err)
	}
}

func categoryKind(parent *int64) string {
	if parent != nil && *parent > 0 {
		return "subcategoría"
	}
	return "categoría"
}

func cleanAccount(username, password string) (string, string, error) {
	username = strings.TrimSpace(username)
	if username == "" || utf8.RuneCountInString(username) > 32 || strings.ContainsAny(username, " \t\r\n") {
		return "", "", &model.StatusError{Status: 400, Msg: "El usuario es obligatorio y debe tener hasta 32 caracteres, sin espacios."}
	}
	if password == "" || len(password) > 72 {
		return "", "", &model.StatusError{Status: 400, Msg: "La contraseña es obligatoria y debe tener hasta 72 caracteres."}
	}
	return username, password, nil
}

func sameText(a, b string) bool {
	if len(a) != len(b) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func badLogin() error {
	return &model.StatusError{Status: 401, Msg: "Usuario o contraseña incorrectos."}
}

func userTaken() error {
	return &model.StatusError{Status: 409, Msg: "Ese usuario ya existe."}
}

func visitorOK(v string) bool {
	if len(v) < 8 || len(v) > 64 {
		return false
	}
	for _, r := range v {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '_' || r == '-' {
			continue
		}
		return false
	}
	return true
}
