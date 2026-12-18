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
	if len(kids) != 2 || kids[0].Slug != "limpieza" || kids[1].Slug != "cocina" {
		t.Fatalf("children: %+v", kids)
	}
	if kids[0].Children == nil {
		t.Fatal("children slice is nil")
	}
}
