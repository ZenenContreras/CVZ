package service

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"strings"
	"unicode/utf8"

	"github.com/ZenenContreras/CVZ/backend/internal/cache"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/jackc/pgx/v5/pgconn"
)

type AdminStore interface {
	CountProductsInCategory(ctx context.Context, id int64) (int, error)
	CategoryByID(ctx context.Context, id int64) (model.Category, error)
	ChildCategories(ctx context.Context, parentID int64) ([]model.Category, error)
	DeleteCategory(ctx context.Context, id int64) error
	InsertCategory(ctx context.Context, name, slug string, parentID *int64) (model.Category, error)
	UpdateCategory(ctx context.Context, id int64, name string, parentID *int64) error
	SetCategoryImage(ctx context.Context, id int64, path string) error
	SwapRootCategoryPosition(ctx context.Context, id int64, dir int) error
	InsertProduct(ctx context.Context, p model.Product) (model.Product, error)
	UpdateProduct(ctx context.Context, p model.Product) (model.Product, error)
	ProductByID(ctx context.Context, id int64) (model.Product, error)
	ListAdminProducts(ctx context.Context, mode string, categoryID int64, query, pattern string, limit, offset int) ([]model.Product, int, error)
	SetProductImage(ctx context.Context, id int64, path string) error
	VariantsByProductID(ctx context.Context, productID int64) ([]model.ProductVariant, error)
	InsertVariant(ctx context.Context, productID int64, name string) (model.ProductVariant, error)
	VariantByID(ctx context.Context, productID, variantID int64) (model.ProductVariant, error)
	UpdateVariant(ctx context.Context, productID, variantID int64, name string, available bool) (model.ProductVariant, error)
	DeleteVariant(ctx context.Context, productID, variantID int64) error
	DeleteProduct(ctx context.Context, id int64) error
	SetVariantImage(ctx context.Context, variantID int64, path string) error
	ListBrands(ctx context.Context) ([]model.Brand, error)
	BrandByID(ctx context.Context, id int64) (model.Brand, error)
	InsertBrand(ctx context.Context, name, slug string) (model.Brand, error)
	UpdateBrand(ctx context.Context, id int64, name string) error
	CountProductsWithBrand(ctx context.Context, id int64) (int, error)
	DeleteBrand(ctx context.Context, id int64) error
}

type Admin struct {
	store  AdminStore
	images string
	cache  *cache.Cache
}

func NewAdmin(store AdminStore, images string, c *cache.Cache) *Admin {
	return &Admin{store: store, images: images, cache: c}
}

func (s *Admin) CreateCategory(ctx context.Context, name string, parentID *int64) (model.Category, error) {
	name, err := cleanName(name)
	if err != nil {
		return model.Category{}, err
	}
	if parentID != nil && *parentID > 0 {
		parentID, err = s.requireRootParent(ctx, 0, parentID)
		if err != nil {
			return model.Category{}, err
		}
	} else {
		parentID = nil
	}
	var saved model.Category
	err = trySlugs(slugify(name), func(slug string) error {
		var insertErr error
		saved, insertErr = s.store.InsertCategory(ctx, name, slug, parentID)
		return insertErr
	})
	if err != nil {
		return model.Category{}, mapCategory(err)
	}
	s.dropCategories(ctx, saved.ParentID)
	return saved, nil
}

func (s *Admin) UpdateCategory(ctx context.Context, id int64, name string, parentID *int64) error {
	name, err := cleanName(name)
	if err != nil {
		return err
	}
	if id < 1 {
		return model.ErrNotFound
	}
	old, err := s.store.CategoryByID(ctx, id)
	if err != nil {
		return err
	}
	if parentID == nil || *parentID < 1 {
		parentID = nil
	} else {
		parentID, err = s.requireRootParent(ctx, id, parentID)
		if err != nil {
			return err
		}
	}
	if err := s.store.UpdateCategory(ctx, id, name, parentID); err != nil {
		return mapCategory(err)
	}
	s.dropCategories(ctx, old.ParentID, parentID)
	return nil
}

func (s *Admin) SaveCategoryImage(ctx context.Context, id int64, r io.Reader) (string, error) {
	if id < 1 {
		return "", model.ErrNotFound
	}
	cat, err := s.store.CategoryByID(ctx, id)
	if err != nil {
		return "", err
	}
	if cat.ParentID != nil {
		return "", &model.StatusError{Status: 400, Msg: "Solo las categorías raíz llevan foto."}
	}
	public, final, err := s.writeImageFile(fmt.Sprintf("c%d", id), r)
	if err != nil {
		return "", err
	}
	if err := s.store.SetCategoryImage(ctx, id, public); err != nil {
		os.Remove(final)
		return "", err
	}
	s.dropCategories(ctx, cat.ParentID)
	return public, nil
}

func (s *Admin) MoveCategory(ctx context.Context, id int64, dir int) error {
	if id < 1 {
		return model.ErrNotFound
	}
	if dir != -1 && dir != 1 {
		return &model.StatusError{Status: 400, Msg: "El movimiento no es válido."}
	}
	if err := s.store.SwapRootCategoryPosition(ctx, id, dir); err != nil {
		return mapCategory(err)
	}
	s.dropCategories(ctx)
	return nil
}

func (s *Admin) requireRootParent(ctx context.Context, id int64, parentID *int64) (*int64, error) {
	if parentID == nil || *parentID < 1 {
		return nil, &model.StatusError{Status: 400, Msg: "Elige una categoría."}
	}
	if id > 0 && *parentID == id {
		return nil, &model.StatusError{Status: 400, Msg: "Una categoría no puede quedar dentro de sí misma."}
	}
	parent, err := s.store.CategoryByID(ctx, *parentID)
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			return nil, &model.StatusError{Status: 400, Msg: "La categoría no existe."}
		}
		return nil, err
	}
	if parent.ParentID != nil {
		return nil, &model.StatusError{Status: 400, Msg: "La subcategoría solo puede quedar dentro de una categoría."}
	}
	return parentID, nil
}

func (s *Admin) DeleteCategory(ctx context.Context, id int64) error {
	if id < 1 {
		return model.ErrNotFound
	}
	products, err := s.store.CountProductsInCategory(ctx, id)
	if err != nil {
		return err
	}
	children, err := s.store.ChildCategories(ctx, id)
	if err != nil {
		return err
	}
	if err := blockCategoryDelete(products, len(children)); err != nil {
		return err
	}
	old, err := s.store.CategoryByID(ctx, id)
	if err != nil {
		return err
	}
	err = s.store.DeleteCategory(ctx, id)
	if isForeignKey(err) {
		return blockCategoryDelete(1, 0)
	}
	if err != nil {
		return err
	}
	s.removeImageStem(fmt.Sprintf("c%d", id))
	s.dropCategories(ctx, old.ParentID)
	return nil
}

func (s *Admin) CreateProduct(ctx context.Context, in model.Product) (model.Product, error) {
	in, err := s.placeProduct(ctx, in)
	if err != nil {
		return model.Product{}, err
	}
	var saved model.Product
	err = trySlugs(slugify(in.Name), func(slug string) error {
		in.Slug = slug
		var insertErr error
		saved, insertErr = s.store.InsertProduct(ctx, in)
		return insertErr
	})
	if err != nil {
		return model.Product{}, mapWrite(err)
	}
	s.afterProduct(ctx, model.Product{}, saved)
	return saved, nil
}

func (s *Admin) UpdateProduct(ctx context.Context, in model.Product) (model.Product, error) {
	in, err := s.placeProduct(ctx, in)
	if err != nil {
		return model.Product{}, err
	}
	if in.ID < 1 {
		return model.Product{}, model.ErrNotFound
	}
	old, err := s.store.ProductByID(ctx, in.ID)
	if err != nil {
		return model.Product{}, err
	}
	saved, err := s.store.UpdateProduct(ctx, in)
	if err != nil {
		return model.Product{}, mapWrite(err)
	}
	s.afterProduct(ctx, old, saved)
	return saved, nil
}

func (s *Admin) Product(ctx context.Context, id int64) (model.Product, error) {
	if id < 1 {
		return model.Product{}, model.ErrNotFound
	}
	product, err := s.store.ProductByID(ctx, id)
	if err != nil {
		return model.Product{}, err
	}
	variants, err := s.store.VariantsByProductID(ctx, id)
	if err != nil {
		return model.Product{}, err
	}
	if len(variants) > 0 {
		product.Variants = variants
	}
	return product, nil
}

func (s *Admin) CreateVariant(ctx context.Context, productID int64, name string) (model.ProductVariant, error) {
	if productID < 1 {
		return model.ProductVariant{}, model.ErrNotFound
	}
	name, err := cleanVariant(name)
	if err != nil {
		return model.ProductVariant{}, err
	}
	if name == "" {
		return model.ProductVariant{}, &model.StatusError{Status: 400, Msg: "La variación es obligatoria."}
	}
	if _, err := s.store.ProductByID(ctx, productID); err != nil {
		return model.ProductVariant{}, err
	}
	saved, err := s.store.InsertVariant(ctx, productID, name)
	if uniqueConstraint(err) == "product_variants_product_name_lower_idx" {
		return model.ProductVariant{}, &model.StatusError{Status: 409, Msg: "Esa variación ya está en el producto."}
	}
	if err != nil {
		return model.ProductVariant{}, err
	}
	s.bumpProduct(ctx, productID)
	return saved, nil
}

func (s *Admin) UpdateVariant(ctx context.Context, productID, variantID int64, name string, available bool) (model.ProductVariant, error) {
	if productID < 1 || variantID < 1 {
		return model.ProductVariant{}, model.ErrNotFound
	}
	name, err := cleanVariant(name)
	if err != nil {
		return model.ProductVariant{}, err
	}
	if name == "" {
		return model.ProductVariant{}, &model.StatusError{Status: 400, Msg: "La variación es obligatoria."}
	}
	saved, err := s.store.UpdateVariant(ctx, productID, variantID, name, available)
	if uniqueConstraint(err) == "product_variants_product_name_lower_idx" {
		return model.ProductVariant{}, &model.StatusError{Status: 409, Msg: "Esa variación ya está en el producto."}
	}
	if err != nil {
		return model.ProductVariant{}, err
	}
	s.bumpProduct(ctx, productID)
	return saved, nil
}

func (s *Admin) DeleteVariant(ctx context.Context, productID, variantID int64) error {
	if productID < 1 || variantID < 1 {
		return model.ErrNotFound
	}
	if err := s.store.DeleteVariant(ctx, productID, variantID); err != nil {
		return err
	}
	s.removeImageStem(fmt.Sprintf("v%d", variantID))
	s.bumpProduct(ctx, productID)
	return nil
}

func (s *Admin) DeleteProduct(ctx context.Context, id int64) error {
	if id < 1 {
		return model.ErrNotFound
	}
	old, err := s.store.ProductByID(ctx, id)
	if err != nil {
		return err
	}
	variants, err := s.store.VariantsByProductID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.store.DeleteProduct(ctx, id); err != nil {
		return err
	}
	s.removeImageStem(fmt.Sprintf("%d", id))
	for _, v := range variants {
		s.removeImageStem(fmt.Sprintf("v%d", v.ID))
	}
	s.afterProduct(ctx, old, model.Product{})
	return nil
}

func (s *Admin) Products(ctx context.Context, categoria, rawQuery string, page, pageSize int) (model.ProductPage, error) {
	query, err := NormalizeQuery(rawQuery)
	if err != nil {
		return model.ProductPage{}, err
	}
	page, pageSize = normalizePage(page, pageSize)
	mode, categoryID, err := parseCategoria(categoria)
	if err != nil {
		return model.ProductPage{}, err
	}
	items, total, err := s.store.ListAdminProducts(ctx, mode, categoryID, query, LikePattern(query), pageSize, (page-1)*pageSize)
	if err != nil {
		return model.ProductPage{}, err
	}
	if items == nil {
		items = []model.Product{}
	}
	return model.ProductPage{Items: items, Total: total, Page: page, PageSize: pageSize}, nil
}

func blockCategoryDelete(products, children int) error {
	if products > 0 {
		return &model.StatusError{
			Status: 409,
			Msg:    "Esa categoría tiene productos. Quítala de esos productos antes de eliminarla.",
		}
	}
	if children > 0 {
		return &model.StatusError{
			Status: 409,
			Msg:    "Esa categoría tiene subcategorías. Elimínalas antes.",
		}
	}
	return nil
}

func parseCategoria(raw string) (string, int64, error) {
	switch raw {
	case "", "todas":
		return "all", 0, nil
	case "sin":
		return "none", 0, nil
	default:
		if len(raw) > 18 {
			return "", 0, &model.StatusError{Status: 400, Msg: "La categoría no es válida."}
		}
		var id int64
		for _, r := range raw {
			if r < '0' || r > '9' {
				return "", 0, &model.StatusError{Status: 400, Msg: "La categoría no es válida."}
			}
			id = id*10 + int64(r-'0')
		}
		if id < 1 {
			return "", 0, &model.StatusError{Status: 400, Msg: "La categoría no es válida."}
		}
		return "one", id, nil
	}
}

func cleanName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > 120 {
		return "", &model.StatusError{Status: 400, Msg: "El nombre es obligatorio y debe tener hasta 120 caracteres."}
	}
	return name, nil
}

func (s *Admin) Brands(ctx context.Context) ([]model.Brand, error) {
	items, err := s.store.ListBrands(ctx)
	if err != nil {
		return nil, err
	}
	if items == nil {
		items = []model.Brand{}
	}
	return items, nil
}

func (s *Admin) CreateBrand(ctx context.Context, name string) (model.Brand, error) {
	name, err := cleanName(name)
	if err != nil {
		return model.Brand{}, err
	}
	var saved model.Brand
	err = trySlugs(slugify(name), func(slug string) error {
		var insertErr error
		saved, insertErr = s.store.InsertBrand(ctx, name, slug)
		return insertErr
	})
	if err != nil {
		return model.Brand{}, err
	}
	s.dropCategories(ctx)
	return saved, nil
}

func (s *Admin) UpdateBrand(ctx context.Context, id int64, name string) error {
	name, err := cleanName(name)
	if err != nil {
		return err
	}
	if id < 1 {
		return model.ErrNotFound
	}
	if err := s.store.UpdateBrand(ctx, id, name); err != nil {
		return err
	}
	s.dropCategories(ctx)
	return nil
}

func (s *Admin) DeleteBrand(ctx context.Context, id int64) error {
	if id < 1 {
		return model.ErrNotFound
	}
	n, err := s.store.CountProductsWithBrand(ctx, id)
	if err != nil {
		return err
	}
	if n > 0 {
		return brandInUse()
	}
	err = s.store.DeleteBrand(ctx, id)
	if isForeignKey(err) {
		return brandInUse()
	}
	if err != nil {
		return err
	}
	s.dropCategories(ctx)
	return nil
}

func brandInUse() error {
	return &model.StatusError{
		Status: 409,
		Msg:    "Esa marca tiene productos. Quítala de esos productos antes de eliminarla.",
	}
}

func (s *Admin) dropCategories(ctx context.Context, parents ...*int64) {
	if s.cache == nil {
		return
	}
	del := []string{cache.CategoriesKey}
	seen := map[int64]struct{}{}
	for _, parent := range parents {
		if parent == nil || *parent < 1 {
			continue
		}
		if _, ok := seen[*parent]; ok {
			continue
		}
		seen[*parent] = struct{}{}
		del = append(del, cache.SubcategoriesKey(*parent))
	}
	s.cache.Invalidate(ctx, del, nil)
}

func (s *Admin) afterProduct(ctx context.Context, old, saved model.Product) {
	if s.cache == nil {
		return
	}
	del := slugKeys(old.Slug, saved.Slug)
	var incr []string
	if saved.ID == 0 || listingChanged(old, saved) {
		incr = s.listvers(ctx, old.CategoryID, saved.CategoryID)
	}
	s.cache.Invalidate(ctx, del, incr)
}

func (s *Admin) bumpProduct(ctx context.Context, id int64) {
	if s.cache == nil {
		return
	}
	product, err := s.store.ProductByID(ctx, id)
	if err != nil {
		log.Printf("cache product %d: %v", id, err)
		return
	}
	s.cache.Invalidate(ctx, slugKeys(product.Slug, product.Slug), s.listvers(ctx, product.CategoryID))
}

func slugKeys(oldSlug, newSlug string) []string {
	oldSlug = strings.TrimSpace(oldSlug)
	newSlug = strings.TrimSpace(newSlug)
	if oldSlug == "" && newSlug == "" {
		return nil
	}
	if newSlug == "" || oldSlug == newSlug {
		return []string{cache.ProductSlugKey(oldSlug)}
	}
	if oldSlug == "" {
		return []string{cache.ProductSlugKey(newSlug)}
	}
	return []string{cache.ProductSlugKey(oldSlug), cache.ProductSlugKey(newSlug)}
}

func listingChanged(old, saved model.Product) bool {
	if saved.Slug != "" && old.Slug != saved.Slug {
		return true
	}
	if old.Name != saved.Name || old.Price != saved.Price || old.Available != saved.Available || old.Active != saved.Active || old.Code != saved.Code || old.MinQty != saved.MinQty || old.Image != saved.Image || old.VariantLabel != saved.VariantLabel {
		return true
	}
	return !sameInt64(old.CategoryID, saved.CategoryID) || !sameInt64(old.BrandID, saved.BrandID) || !sameInt64(old.Price6, saved.Price6) || !sameInt64(old.Price12, saved.Price12)
}

func sameInt64(a, b *int64) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}

func (s *Admin) listvers(ctx context.Context, ids ...*int64) []string {
	seen := map[int64]struct{}{0: {}}
	keys := []string{cache.ListVerKey(0)}
	for _, id := range ids {
		if id == nil {
			continue
		}
		s.addVer(ctx, *id, seen, &keys)
	}
	return keys
}

func (s *Admin) addVer(ctx context.Context, id int64, seen map[int64]struct{}, keys *[]string) {
	if id < 1 {
		return
	}
	if _, ok := seen[id]; ok {
		return
	}
	seen[id] = struct{}{}
	*keys = append(*keys, cache.ListVerKey(id))
	cat, err := s.store.CategoryByID(ctx, id)
	if err != nil || cat.ParentID == nil {
		return
	}
	s.addVer(ctx, *cat.ParentID, seen, keys)
}

func (s *Admin) placeProduct(ctx context.Context, in model.Product) (model.Product, error) {
	in, err := cleanProduct(in)
	if err != nil {
		return model.Product{}, err
	}
	found := false
	var parent *int64
	var name string
	childCount := 0
	if in.CategoryID != nil && *in.CategoryID > 0 {
		cat, lookupErr := s.store.CategoryByID(ctx, *in.CategoryID)
		if lookupErr != nil && !errors.Is(lookupErr, model.ErrNotFound) {
			return model.Product{}, lookupErr
		}
		if lookupErr == nil {
			found = true
			parent = cat.ParentID
			name = cat.Name
		}
	}
	if found && parent == nil {
		kids, lookupErr := s.store.ChildCategories(ctx, *in.CategoryID)
		if lookupErr != nil {
			return model.Product{}, lookupErr
		}
		childCount = len(kids)
	}
	in.CategoryID, err = placeCategory(in.CategoryID, parent, found, childCount, name)
	if err != nil {
		return model.Product{}, err
	}
	in.BrandID = normalizeBrand(in.BrandID)
	if in.BrandID != nil {
		if _, lookupErr := s.store.BrandByID(ctx, *in.BrandID); lookupErr != nil {
			if errors.Is(lookupErr, model.ErrNotFound) {
				return model.Product{}, &model.StatusError{Status: 400, Msg: "La marca no existe."}
			}
			return model.Product{}, lookupErr
		}
	}
	return in, nil
}

func placeCategory(id, parentID *int64, found bool, childCount int, name string) (*int64, error) {
	if !found || id == nil || *id < 1 {
		return nil, &model.StatusError{Status: 400, Msg: "Elige una categoría."}
	}
	if parentID != nil {
		return id, nil
	}
	if childCount == 0 {
		return nil, &model.StatusError{Status: 400, Msg: "Crea una subcategoría en " + name + " antes de meter el producto."}
	}
	return nil, &model.StatusError{Status: 400, Msg: "Asignale una subcategoría al producto."}
}

func normalizeBrand(id *int64) *int64 {
	if id == nil || *id < 1 {
		return nil
	}
	return id
}

func cleanProduct(in model.Product) (model.Product, error) {
	name, err := cleanName(in.Name)
	if err != nil {
		return model.Product{}, err
	}
	in.Name = name
	code, err := cleanCode(in.Code)
	if err != nil {
		return model.Product{}, err
	}
	in.Code = code
	label, err := cleanVariant(in.VariantLabel)
	if err != nil {
		return model.Product{}, err
	}
	in.VariantLabel = label
	in.Description = strings.TrimSpace(in.Description)
	if utf8.RuneCountInString(in.Description) > 4000 {
		return model.Product{}, &model.StatusError{Status: 400, Msg: "La descripción es demasiado larga."}
	}
	if in.Price < 0 {
		return model.Product{}, &model.StatusError{Status: 400, Msg: "El precio no puede ser negativo."}
	}
	if err := cleanPriceTiers(&in); err != nil {
		return model.Product{}, err
	}
	if in.MinQty < 1 {
		return model.Product{}, &model.StatusError{Status: 400, Msg: "El mínimo de compra debe ser 1 o más."}
	}
	if in.CategoryID != nil && *in.CategoryID < 1 {
		in.CategoryID = nil
	}
	return in, nil
}

func cleanPriceTiers(in *model.Product) error {
	if in.Price6 != nil {
		if *in.Price6 < 0 {
			return &model.StatusError{Status: 400, Msg: "El precio desde 6 no puede ser negativo."}
		}
		if *in.Price6 > in.Price {
			return &model.StatusError{Status: 400, Msg: "El precio desde 6 no puede ser mayor que el precio base."}
		}
	}
	if in.Price12 != nil {
		if *in.Price12 < 0 {
			return &model.StatusError{Status: 400, Msg: "El precio desde 12 no puede ser negativo."}
		}
		if *in.Price12 > in.Price {
			return &model.StatusError{Status: 400, Msg: "El precio desde 12 no puede ser mayor que el precio base."}
		}
		if in.Price6 != nil && *in.Price12 > *in.Price6 {
			return &model.StatusError{Status: 400, Msg: "El precio desde 12 no puede ser mayor que el de 6."}
		}
	}
	return nil
}

func slugify(name string) string {
	name = strings.ToLower(strings.TrimSpace(name))
	name = strings.NewReplacer(
		"á", "a", "à", "a", "ä", "a", "â", "a",
		"é", "e", "è", "e", "ë", "e", "ê", "e",
		"í", "i", "ì", "i", "ï", "i", "î", "i",
		"ó", "o", "ò", "o", "ö", "o", "ô", "o",
		"ú", "u", "ù", "u", "ü", "u", "û", "u",
		"ñ", "n", "ç", "c",
	).Replace(name)
	var b strings.Builder
	hyphen := false
	for _, r := range name {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
			hyphen = false
			continue
		}
		if !hyphen && b.Len() > 0 {
			b.WriteByte('-')
			hyphen = true
		}
	}
	return strings.Trim(b.String(), "-")
}

// shortcut: 20 slugs por nombre, cambiar el nombre cuando se agoten.
func trySlugs(base string, fn func(string) error) error {
	if base == "" {
		return &model.StatusError{Status: 400, Msg: "El nombre no sirve para la dirección del catálogo."}
	}
	var err error
	for i := 0; i < 20; i++ {
		slug := base
		if i > 0 {
			slug = fmt.Sprintf("%s-%d", base, i+1)
		}
		err = fn(slug)
		if err == nil {
			return nil
		}
		if uniqueConstraint(err) == "products_code_lower_idx" {
			return &model.StatusError{Status: 409, Msg: "Esa referencia ya está usada."}
		}
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			continue
		}
		return err
	}
	return &model.StatusError{Status: 409, Msg: "Ya hay demasiados elementos con ese nombre."}
}

func uniqueConstraint(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return pgErr.ConstraintName
	}
	return ""
}

func cleanCode(code string) (string, error) {
	for _, r := range code {
		if r < 32 || r == 127 {
			return "", &model.StatusError{Status: 400, Msg: "El código tiene caracteres que no se pueden usar."}
		}
	}
	code = strings.TrimSpace(code)
	if code == "" {
		return "", nil
	}
	if utf8.RuneCountInString(code) > 40 {
		return "", &model.StatusError{Status: 400, Msg: "El código debe tener hasta 40 caracteres."}
	}
	return code, nil
}

func cleanVariant(variant string) (string, error) {
	for _, r := range variant {
		if r < 32 || r == 127 {
			return "", &model.StatusError{Status: 400, Msg: "La variación tiene caracteres que no se pueden usar."}
		}
	}
	variant = strings.TrimSpace(variant)
	if utf8.RuneCountInString(variant) > 40 {
		return "", &model.StatusError{Status: 400, Msg: "La variación debe tener hasta 40 caracteres."}
	}
	return variant, nil
}

func mapWrite(err error) error {
	if uniqueConstraint(err) == "products_code_lower_idx" {
		return &model.StatusError{Status: 409, Msg: "Esa referencia ya está usada."}
	}
	return mapCategory(err)
}

func isForeignKey(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23503"
}

func mapCategory(err error) error {
	if isForeignKey(err) {
		return &model.StatusError{Status: 400, Msg: "La categoría no existe."}
	}
	return err
}
