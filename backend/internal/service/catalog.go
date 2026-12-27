package service

import (
	"context"
	"errors"
	"sort"
	"strconv"
	"strings"

	"github.com/ZenenContreras/CVZ/backend/internal/cache"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"golang.org/x/text/collate"
	"golang.org/x/text/language"
)

const maxCartProductIDs = 50

type CatalogStore interface {
	ListCategories(ctx context.Context) ([]model.Category, error)
	CategoryBySlug(ctx context.Context, slug string) (model.Category, error)
	ChildCategories(ctx context.Context, parentID int64) ([]model.Category, error)
	PriceBounds(ctx context.Context, categorySlug string) (min, max int64, err error)
	ListProducts(ctx context.Context, categorySlug, query string, patterns []string, minPrice, maxPrice *int64, limit, offset int) ([]model.Product, int, error)
	ProductBySlug(ctx context.Context, slug string) (model.Product, error)
	VariantsByProductID(ctx context.Context, productID int64) ([]model.ProductVariant, error)
	ProductsForOrder(ctx context.Context, ids []int64) ([]model.Product, error)
}

type Catalog struct {
	store CatalogStore
	cache *cache.Cache
}

func NewCatalog(store CatalogStore, c *cache.Cache) *Catalog {
	return &Catalog{store: store, cache: c}
}

func (s *Catalog) Categories(ctx context.Context) ([]model.Category, error) {
	return cache.GetOrLoad(ctx, s.cache, cache.CategoriesKey, cache.CategoryOptions(), func(ctx context.Context) ([]model.Category, error) {
		flat, err := s.store.ListCategories(ctx)
		if err != nil {
			return nil, err
		}
		return buildTree(flat), nil
	})
}

func (s *Catalog) Category(ctx context.Context, slug string) (model.Category, error) {
	cat, err := s.store.CategoryBySlug(ctx, slug)
	if err != nil {
		return model.Category{}, err
	}
	kids, err := cache.GetOrLoad(ctx, s.cache, cache.SubcategoriesKey(cat.ID), cache.SubcategoryOptions(), func(ctx context.Context) ([]model.Category, error) {
		rows, err := s.store.ChildCategories(ctx, cat.ID)
		if err != nil {
			return nil, err
		}
		if rows == nil {
			rows = []model.Category{}
		}
		sortSubcategories(rows)
		return rows, nil
	})
	if err != nil {
		return model.Category{}, err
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
	load := func(ctx context.Context) (model.ProductPage, error) {
		return s.loadProducts(ctx, categorySlug, query, minPrice, maxPrice, page, pageSize)
	}
	if !bareListing(query, minPrice, maxPrice) || s.cache == nil {
		return load(ctx)
	}
	var catID int64
	if categorySlug != "" {
		cat, err := s.store.CategoryBySlug(ctx, categorySlug)
		if err != nil {
			if errors.Is(err, model.ErrNotFound) {
				return load(ctx)
			}
			return model.ProductPage{}, err
		}
		catID = cat.ID
	}
	ver, ok := s.cache.ListVer(ctx, catID)
	if !ok {
		return load(ctx)
	}
	return cache.GetOrLoad(ctx, s.cache, cache.ProductsKey(catID, ver, page, pageSize), cache.ListOptions(), load)
}

func bareListing(query string, minPrice, maxPrice *int64) bool {
	return query == "" && minPrice == nil && maxPrice == nil
}

func (s *Catalog) loadProducts(ctx context.Context, categorySlug, query string, minPrice, maxPrice *int64, page, pageSize int) (model.ProductPage, error) {
	items, total, err := s.store.ListProducts(ctx, categorySlug, query, LikePatterns(query), minPrice, maxPrice, pageSize, (page-1)*pageSize)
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
	return cache.GetOrLoad(ctx, s.cache, cache.ProductSlugKey(slug), cache.ProductOptions(), func(ctx context.Context) (model.Product, error) {
		product, err := s.store.ProductBySlug(ctx, slug)
		if err != nil {
			return model.Product{}, err
		}
		variants, err := s.store.VariantsByProductID(ctx, product.ID)
		if err != nil {
			return model.Product{}, err
		}
		if len(variants) > 0 {
			product.Variants = variants
		}
		return product, nil
	})
}

func (s *Catalog) ProductsByIDs(ctx context.Context, raw string) ([]model.Product, error) {
	ids, err := ParseProductIDs(raw)
	if err != nil {
		return nil, err
	}
	items, err := s.store.ProductsForOrder(ctx, ids)
	if err != nil {
		return nil, err
	}
	if items == nil {
		items = []model.Product{}
	}
	return items, nil
}

// ParseProductIDs accepts "1,2,3". Duplicates are dropped. Empty, zero, junk or more than 50 → 400.
func ParseProductIDs(raw string) ([]int64, error) {
	parts := strings.Split(raw, ",")
	seen := make(map[int64]struct{}, len(parts))
	ids := make([]int64, 0, len(parts))
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		id, err := strconv.ParseInt(part, 10, 64)
		if err != nil || id < 1 {
			return nil, &model.StatusError{Status: 400, Msg: "Los identificadores no son válidos."}
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		ids = append(ids, id)
	}
	if len(ids) == 0 {
		return nil, &model.StatusError{Status: 400, Msg: "Indica al menos un producto."}
	}
	if len(ids) > maxCartProductIDs {
		return nil, &model.StatusError{Status: 400, Msg: "Demasiados productos."}
	}
	return ids, nil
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
	sortChildNodes(n.children)
	c := n.cat
	c.Children = make([]model.Category, len(n.children))
	for i, child := range n.children {
		c.Children[i] = toCategory(child)
		c.ProductCount += c.Children[i].ProductCount
	}
	return c
}

func sortChildNodes(nodes []*treeNode) {
	c := collate.New(language.Spanish, collate.IgnoreCase)
	sort.Slice(nodes, func(i, j int) bool {
		return subcategoryLess(c, nodes[i].cat, nodes[j].cat)
	})
}

func sortSubcategories(cats []model.Category) {
	c := collate.New(language.Spanish, collate.IgnoreCase)
	sort.Slice(cats, func(i, j int) bool {
		return subcategoryLess(c, cats[i], cats[j])
	})
}

func subcategoryLess(c *collate.Collator, a, b model.Category) bool {
	ao, bo := isOtros(a.Name), isOtros(b.Name)
	if ao != bo {
		return !ao
	}
	if n := c.CompareString(a.Name, b.Name); n != 0 {
		return n < 0
	}
	return a.ID < b.ID
}

func isOtros(name string) bool {
	return strings.EqualFold(strings.TrimSpace(name), "otros")
}
