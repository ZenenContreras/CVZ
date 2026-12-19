package service

import (
	"context"
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/cache"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

func TestUpdateProductCommitsBeforeCacheAndRenamesSlug(t *testing.T) {
	catID := int64(2)
	old := productRow(catID, "viejo", "antes")
	var seq []string
	mem := cache.NewMem()
	admin := NewAdmin(&renameStore{seq: &seq, old: old, slug: "nuevo"}, "", cache.New(seqMem{Mem: mem, seq: &seq}))
	_, err := admin.UpdateProduct(context.Background(), productRow(catID, "", "antes"))
	if err != nil {
		t.Fatal(err)
	}
	if len(seq) != 3 || seq[0] != "db" || seq[1] != "redis" || seq[2] != "publish" {
		t.Fatalf("orden %v", seq)
	}
	dels := mem.Dels()
	if len(dels) != 1 || !hasAll(dels[0], cache.ProductSlugKey("viejo"), cache.ProductSlugKey("nuevo")) {
		t.Fatalf("del %v", dels)
	}
	incrs := mem.Incrs()
	if len(incrs) != 1 || !hasAll(incrs[0], cache.ListVerKey(0), cache.ListVerKey(2), cache.ListVerKey(1)) {
		t.Fatalf("incr %v", incrs)
	}
}

func TestHideProductDropsCategoryCache(t *testing.T) {
	catID := int64(2)
	old := productRow(catID, "viejo", "antes")
	old.Active = true
	var seq []string
	mem := cache.NewMem()
	admin := NewAdmin(&renameStore{seq: &seq, old: old, slug: "viejo"}, "", cache.New(seqMem{Mem: mem, seq: &seq}))
	next := productRow(catID, "", "antes")
	next.Active = false
	if _, err := admin.UpdateProduct(context.Background(), next); err != nil {
		t.Fatal(err)
	}
	dels := mem.Dels()
	if len(dels) != 1 || !hasAll(dels[0], cache.ProductSlugKey("viejo"), cache.CategoriesKey) {
		t.Fatalf("del %v", dels)
	}
}

func TestDescriptionEditSkipsListVersion(t *testing.T) {
	catID := int64(2)
	old := productRow(catID, "viejo", "antes")
	var seq []string
	mem := cache.NewMem()
	admin := NewAdmin(&renameStore{seq: &seq, old: old, slug: "viejo"}, "", cache.New(seqMem{Mem: mem, seq: &seq}))
	_, err := admin.UpdateProduct(context.Background(), productRow(catID, "", "despues"))
	if err != nil {
		t.Fatal(err)
	}
	dels := mem.Dels()
	if len(dels) != 1 || len(dels[0]) != 1 || dels[0][0] != cache.ProductSlugKey("viejo") {
		t.Fatalf("del %v", dels)
	}
	if inc := mem.Incrs(); len(inc) != 1 || len(inc[0]) != 0 {
		t.Fatalf("incr %v", inc)
	}
}

func productRow(catID int64, slug, description string) model.Product {
	return model.Product{
		ID: catID + 7, CategoryID: &catID, Name: "Tinte", Slug: slug,
		Description: description, Price: 1000, MinQty: 1, Code: "T1",
	}
}

type seqMem struct {
	*cache.Mem
	seq *[]string
}

func (s seqMem) Apply(ctx context.Context, del, incr []string) error {
	*s.seq = append(*s.seq, "redis")
	return s.Mem.Apply(ctx, del, incr)
}

func (s seqMem) Publish(ctx context.Context, payload string) error {
	*s.seq = append(*s.seq, "publish")
	return s.Mem.Publish(ctx, payload)
}

type renameStore struct {
	baseStore
	seq  *[]string
	old  model.Product
	slug string
}

func (s *renameStore) ProductByID(context.Context, int64) (model.Product, error) {
	return s.old, nil
}

func (s *renameStore) UpdateProduct(_ context.Context, in model.Product) (model.Product, error) {
	*s.seq = append(*s.seq, "db")
	in.ID = s.old.ID
	in.Slug = s.slug
	return in, nil
}

func (s *renameStore) CategoryByID(_ context.Context, id int64) (model.Category, error) {
	if id == 2 {
		parent := int64(1)
		return model.Category{ID: 2, ParentID: &parent, Name: "Capilar"}, nil
	}
	return model.Category{ID: id, Name: "Belleza"}, nil
}

type baseStore struct{}

func (baseStore) CountProductsInCategory(context.Context, int64) (int, error) { return 0, nil }
func (baseStore) CategoryByID(context.Context, int64) (model.Category, error) {
	return model.Category{}, nil
}
func (baseStore) ChildCategories(context.Context, int64) ([]model.Category, error) {
	return nil, nil
}
func (baseStore) DeleteCategory(context.Context, int64) error { return nil }
func (baseStore) InsertCategory(context.Context, string, string, *int64) (model.Category, error) {
	return model.Category{}, nil
}
func (baseStore) UpdateCategory(context.Context, int64, string, *int64) error { return nil }
func (baseStore) SetCategoryImage(context.Context, int64, string) error       { return nil }
func (baseStore) SwapRootCategoryPosition(context.Context, int64, int) error  { return nil }
func (baseStore) InsertProduct(context.Context, model.Product) (model.Product, error) {
	return model.Product{}, nil
}
func (baseStore) UpdateProduct(context.Context, model.Product) (model.Product, error) {
	return model.Product{}, nil
}
func (baseStore) ProductByID(context.Context, int64) (model.Product, error) {
	return model.Product{}, nil
}
func (baseStore) ListAdminProducts(context.Context, string, int64, string, []string, int, int) ([]model.Product, int, error) {
	return nil, 0, nil
}
func (baseStore) SetProductImage(context.Context, int64, string) error { return nil }
func (baseStore) VariantsByProductID(context.Context, int64) ([]model.ProductVariant, error) {
	return nil, nil
}
func (baseStore) InsertVariant(context.Context, int64, string) (model.ProductVariant, error) {
	return model.ProductVariant{}, nil
}
func (baseStore) VariantByID(context.Context, int64, int64) (model.ProductVariant, error) {
	return model.ProductVariant{}, nil
}
func (baseStore) UpdateVariant(context.Context, int64, int64, string, bool) (model.ProductVariant, error) {
	return model.ProductVariant{}, nil
}
func (baseStore) DeleteVariant(context.Context, int64, int64) error { return nil }
func (baseStore) DeleteProduct(context.Context, int64) error        { return nil }
func (baseStore) SetVariantImage(context.Context, int64, string) error {
	return nil
}
func hasAll(got []string, want ...string) bool {
	seen := map[string]struct{}{}
	for _, key := range got {
		seen[key] = struct{}{}
	}
	for _, key := range want {
		if _, ok := seen[key]; !ok {
			return false
		}
	}
	return true
}
