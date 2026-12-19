package handler

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/auth"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
)

func TestStaffTokenCannotCreateStaff(t *testing.T) {
	token, err := auth.Sign("ana", auth.RoleStaff, "secret", time.Now().Add(time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	h := NewAdmin(service.NewAdmin(ownerStub{}, "", nil), nil, "secret")
	mux := http.NewServeMux()
	h.Register(mux)
	req := httptest.NewRequest(http.MethodPost, "/api/admin/staff", strings.NewReader(`{"username":"ana","password":"clave"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("%d %s", rec.Code, rec.Body.String())
	}
}

type ownerStub struct{}

func (ownerStub) CountProductsInCategory(context.Context, int64) (int, error) { return 0, nil }
func (ownerStub) CategoryByID(context.Context, int64) (model.Category, error) {
	return model.Category{}, nil
}
func (ownerStub) ChildCategories(context.Context, int64) ([]model.Category, error) {
	return nil, nil
}
func (ownerStub) DeleteCategory(context.Context, int64) error { return nil }
func (ownerStub) InsertCategory(context.Context, string, string, *int64) (model.Category, error) {
	return model.Category{}, nil
}
func (ownerStub) UpdateCategory(context.Context, int64, string, *int64) error { return nil }
func (ownerStub) SetCategoryImage(context.Context, int64, string) error       { return nil }
func (ownerStub) SwapRootCategoryPosition(context.Context, int64, int) error  { return nil }
func (ownerStub) InsertProduct(context.Context, model.Product) (model.Product, error) {
	return model.Product{}, nil
}
func (ownerStub) UpdateProduct(context.Context, model.Product) (model.Product, error) {
	return model.Product{}, nil
}
func (ownerStub) ProductByID(context.Context, int64) (model.Product, error) {
	return model.Product{}, nil
}
func (ownerStub) ListAdminProducts(context.Context, string, int64, string, []string, int, int) ([]model.Product, int, error) {
	return nil, 0, nil
}
func (ownerStub) SetProductImage(context.Context, int64, string) error { return nil }
func (ownerStub) VariantsByProductID(context.Context, int64) ([]model.ProductVariant, error) {
	return nil, nil
}
func (ownerStub) InsertVariant(context.Context, int64, string) (model.ProductVariant, error) {
	return model.ProductVariant{}, nil
}
func (ownerStub) VariantByID(context.Context, int64, int64) (model.ProductVariant, error) {
	return model.ProductVariant{}, nil
}
func (ownerStub) UpdateVariant(context.Context, int64, int64, string, bool) (model.ProductVariant, error) {
	return model.ProductVariant{}, nil
}
func (ownerStub) DeleteVariant(context.Context, int64, int64) error { return nil }
func (ownerStub) DeleteProduct(context.Context, int64) error        { return nil }
func (ownerStub) SetVariantImage(context.Context, int64, string) error {
	return nil
}
