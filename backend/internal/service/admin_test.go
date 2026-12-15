package service

import (
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/jackc/pgx/v5/pgconn"
)

func TestSlugify(t *testing.T) {
	got := slugify("  Piñatería y Dulcería  ")
	if got != "pinateria-y-dulceria" {
		t.Fatalf("slug: %q", got)
	}
	if slugify("???") != "" {
		t.Fatal("expected empty slug")
	}
}

func TestTrySlugsSkipsTaken(t *testing.T) {
	var got []string
	err := trySlugs("olla", func(slug string) error {
		got = append(got, slug)
		if slug == "olla" {
			return &pgconn.PgError{Code: "23505"}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[1] != "olla-2" {
		t.Fatalf("%v", got)
	}
}

func TestBlockCategoryDelete(t *testing.T) {
	if err := blockCategoryDelete(2, 0); err == nil {
		t.Fatal("products should block delete")
	}
	if err := blockCategoryDelete(0, 1); err == nil {
		t.Fatal("children should block delete")
	}
	if err := blockCategoryDelete(0, 0); err != nil {
		t.Fatal(err)
	}
}

func TestRequireSubcategoryAndBrand(t *testing.T) {
	id := int64(2)
	parent := int64(1)
	if _, err := requireSubcategory(nil, nil, false); err == nil {
		t.Fatal("sin subcategoría debería fallar")
	}
	if _, err := requireSubcategory(&id, nil, true); err == nil {
		t.Fatal("una categoría raíz no es subcategoría")
	}
	got, err := requireSubcategory(&id, &parent, true)
	if err != nil || got == nil || *got != id {
		t.Fatalf("subcategoría: %v %v", got, err)
	}
	zero := int64(0)
	if normalizeBrand(nil) != nil || normalizeBrand(&zero) != nil {
		t.Fatal("marca vacía debería quedar en nulo")
	}
	five := int64(5)
	if brand := normalizeBrand(&five); brand == nil || *brand != 5 {
		t.Fatalf("marca: %v", brand)
	}
}

func TestCleanProductMinQty(t *testing.T) {
	_, err := cleanProduct(model.Product{Name: "Cuaderno", MinQty: 0})
	if err == nil {
		t.Fatal("min_qty 0 should fail")
	}
	got, err := cleanProduct(model.Product{Name: "Cuaderno", MinQty: 6})
	if err != nil {
		t.Fatal(err)
	}
	if got.MinQty != 6 {
		t.Fatalf("min_qty: %d", got.MinQty)
	}
}

func TestCleanProductPriceTiers(t *testing.T) {
	six := int64(900)
	twelve := int64(950)
	_, err := cleanProduct(model.Product{Name: "Vaso", Price: 1000, Price6: &six, Price12: &twelve, MinQty: 1})
	if err == nil {
		t.Fatal("price_12 above price_6 should fail")
	}
	twelve = 800
	got, err := cleanProduct(model.Product{Name: "Vaso", Price: 1000, Price6: &six, Price12: &twelve, MinQty: 1})
	if err != nil {
		t.Fatal(err)
	}
	if got.Price12 == nil || *got.Price12 != 800 {
		t.Fatalf("price_12: %v", got.Price12)
	}
}
