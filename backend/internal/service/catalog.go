package service

import (
	"context"
	"sort"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

type CatalogStore interface {
	ListCategories(ctx context.Context) ([]model.Category, error)
	CategoryBySlug(ctx context.Context, slug string) (model.Category, error)
	ChildCategories(ctx context.Context, parentID int64) ([]model.Category, error)
	PriceBounds(ctx context.Context, categorySlug string) (min, max int64, err error)
	ListProducts(ctx context.Context, categorySlug, query, pattern string, minPrice, maxPrice *int64, limit, offset int) ([]model.Product, int, error)
	ProductBySlug(ctx context.Context, slug string) (model.Product, error)
	ProductsByCode(ctx context.Context, code string, exceptID int64) ([]model.Product, error)
}

type Catalog struct {
	store CatalogStore
}

func NewCatalog(store CatalogStore) *Catalog {
	return &Catalog{store: store}
}

func (s *Catalog) Categories(ctx context.Context) ([]model.Category, error) {
	flat, err := s.store.ListCategories(ctx)
	if err != nil {
		return nil, err
	}
	return buildTree(flat), nil
}

func (s *Catalog) Category(ctx context.Context, slug string) (model.Category, error) {
	cat, err := s.store.CategoryBySlug(ctx, slug)
	if err != nil {
		return model.Category{}, err
	}
	kids, err := s.store.ChildCategories(ctx, cat.ID)
	if err != nil {
		return model.Category{}, err
	}
	if kids == nil {
		kids = []model.Category{}
	}
	cat.Children = kids
	min, max, err := s.store.PriceBounds(ctx, slug)
	if err != nil {
		return model.Category{}, err
	}
	if max > 0 {
		cat.PriceMin = &min
		cat.PriceMax = &max
	}
	return cat, nil
}

func (s *Catalog) Products(ctx context.Context, categorySlug, rawQuery string, minPrice, maxPrice *int64, page, pageSize int) (model.ProductPage, error) {
	query, err := NormalizeQuery(rawQuery)
	if err != nil {
		return model.ProductPage{}, err
	}
	if err := checkPriceRange(minPrice, maxPrice); err != nil {
		return model.ProductPage{}, err
	}
	page, pageSize = normalizePage(page, pageSize)
	items, total, err := s.store.ListProducts(ctx, categorySlug, query, LikePattern(query), minPrice, maxPrice, pageSize, (page-1)*pageSize)
	if err != nil {
		return model.ProductPage{}, err
	}
	if items == nil {
		items = []model.Product{}
	}
	return model.ProductPage{Items: items, Total: total, Page: page, PageSize: pageSize}, nil
}

func checkPriceRange(minPrice, maxPrice *int64) error {
	if minPrice != nil && *minPrice < 0 {
		return &model.StatusError{Status: 400, Msg: "El precio mínimo no puede ser negativo."}
	}
	if maxPrice != nil && *maxPrice < 0 {
		return &model.StatusError{Status: 400, Msg: "El precio máximo no puede ser negativo."}
	}
	if minPrice != nil && maxPrice != nil && *minPrice > *maxPrice {
		return &model.StatusError{Status: 400, Msg: "El precio mínimo no puede ser mayor que el máximo."}
	}
	return nil
}

func (s *Catalog) Product(ctx context.Context, slug string) (model.Product, error) {
	product, err := s.store.ProductBySlug(ctx, slug)
	if err != nil {
		return model.Product{}, err
	}
	if product.Code == "" {
		return product, nil
	}
	items, err := s.store.ProductsByCode(ctx, product.Code, 0)
	if err != nil {
		return model.Product{}, err
	}
	out := make([]model.Product, 0, len(items))
	for _, item := range items {
		if !item.Active {
			continue
		}
		item.Variants = nil
		out = append(out, item)
	}
	if len(out) > 1 {
		product.Variants = out
	}
	return product, nil
}

func normalizePage(page, pageSize int) (int, int) {
	if page < 1 {
		page = 1
	}
	if page > 10000 {
		page = 10000
	}
	if pageSize < 1 {
		pageSize = 24
	}
	if pageSize > 100 {
		pageSize = 100
	}
	return page, pageSize
}

type treeNode struct {
	cat      model.Category
	children []*treeNode
}

func buildTree(flat []model.Category) []model.Category {
	nodes := make(map[int64]*treeNode, len(flat))
	for i := range flat {
		c := flat[i]
		c.Children = []model.Category{}
		nodes[c.ID] = &treeNode{cat: c}
	}

	roots := make([]*treeNode, 0)
	for _, n := range nodes {
		if n.cat.ParentID == nil {
			roots = append(roots, n)
			continue
		}
		parent, ok := nodes[*n.cat.ParentID]
		if !ok {
			continue
		}
		parent.children = append(parent.children, n)
	}

	sortTree(roots)
	out := make([]model.Category, len(roots))
	for i, n := range roots {
		out[i] = toCategory(n)
	}
	return out
}

func sortTree(nodes []*treeNode) {
	sort.Slice(nodes, func(i, j int) bool {
		if nodes[i].cat.Position != nodes[j].cat.Position {
			return nodes[i].cat.Position < nodes[j].cat.Position
		}
		return nodes[i].cat.ID < nodes[j].cat.ID
	})
}

func toCategory(n *treeNode) model.Category {
	sortTree(n.children)
	c := n.cat
	c.Children = make([]model.Category, len(n.children))
	for i, child := range n.children {
		c.Children[i] = toCategory(child)
	}
	return c
}
