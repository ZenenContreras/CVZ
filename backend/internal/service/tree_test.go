package service

import (
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

func TestBuildTree(t *testing.T) {
	hogar := int64(1)
	missing := int64(99)
	flat := []model.Category{
		{ID: 2, ParentID: &hogar, Name: "Cocina", Slug: "cocina", Position: 2, ProductCount: 4},
		{ID: 1, Name: "Hogar", Slug: "hogar", Position: 1, ProductCount: 1},
		{ID: 3, ParentID: &hogar, Name: "Limpieza", Slug: "limpieza", Position: 1, ProductCount: 2},
		{ID: 4, ParentID: &missing, Name: "Huérfana", Slug: "huerfana"},
	}

	tree := buildTree(flat)
	if len(tree) != 1 || tree[0].Slug != "hogar" {
		t.Fatalf("roots: %+v", tree)
	}
	if tree[0].ProductCount != 7 {
		t.Fatalf("count: %d", tree[0].ProductCount)
	}
	kids := tree[0].Children
	if len(kids) != 2 || kids[0].Slug != "cocina" || kids[1].Slug != "limpieza" {
		t.Fatalf("children: %+v", kids)
	}
	if kids[0].Children == nil {
		t.Fatal("children slice is nil")
	}
}

func TestBuildTreeSubcategoriesAlphaOtrosLast(t *testing.T) {
	hogar := int64(1)
	flat := []model.Category{
		{ID: 1, Name: "Hogar", Slug: "hogar", Position: 1},
		{ID: 2, ParentID: &hogar, Name: "Otros", Slug: "otros", Position: 1},
		{ID: 3, ParentID: &hogar, Name: "Útiles", Slug: "utiles", Position: 2},
		{ID: 4, ParentID: &hogar, Name: "Cocina", Slug: "cocina", Position: 3},
		{ID: 5, ParentID: &hogar, Name: "aseo", Slug: "aseo", Position: 4},
	}

	kids := buildTree(flat)[0].Children
	if len(kids) != 4 || kids[0].Slug != "aseo" || kids[1].Slug != "cocina" || kids[2].Slug != "utiles" || kids[3].Slug != "otros" {
		t.Fatalf("children: %+v", kids)
	}
}

func TestSortSubcategoriesOtrosLast(t *testing.T) {
	cats := []model.Category{
		{ID: 1, Name: "Otros"},
		{ID: 2, Name: "Zapatos"},
		{ID: 3, Name: "Árbol"},
	}
	sortSubcategories(cats)
	if cats[0].Name != "Árbol" || cats[1].Name != "Zapatos" || cats[2].Name != "Otros" {
		t.Fatalf("order: %+v", cats)
	}
}
