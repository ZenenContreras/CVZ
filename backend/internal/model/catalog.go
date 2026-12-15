package model

import "errors"

var ErrNotFound = errors.New("not found")

type StatusError struct {
	Status int
	Msg    string
}

func (e *StatusError) Error() string { return e.Msg }

type Brand struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
	Slug string `json:"slug"`
}

type Category struct {
	ID       int64      `json:"id"`
	ParentID *int64     `json:"parent_id,omitempty"`
	Name     string     `json:"name"`
	Slug     string     `json:"slug"`
	Image    string     `json:"image"`
	Position int        `json:"-"`
	Children []Category `json:"children"`
	Brands   []Brand    `json:"brands,omitempty"`
	PriceMin *int64     `json:"price_min,omitempty"`
	PriceMax *int64     `json:"price_max,omitempty"`
}

type ProductVariant struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	Image     string `json:"image"`
	Available bool   `json:"available"`
}

type Product struct {
	ID           int64            `json:"id"`
	CategoryID   *int64           `json:"category_id"`
	BrandID      *int64           `json:"brand_id"`
	Name         string           `json:"name"`
	Slug         string           `json:"slug"`
	Description  string           `json:"description"`
	Price        int64            `json:"price"`
	Price6       *int64           `json:"price_6"`
	Price12      *int64           `json:"price_12"`
	Available    bool             `json:"available"`
	Active       bool             `json:"active"`
	Code         string           `json:"code"`
	VariantLabel string           `json:"variant_label"`
	Image        string           `json:"image"`
	MinQty       int              `json:"min_qty"`
	HasVariants  bool             `json:"has_variants,omitempty"`
	Variants     []ProductVariant `json:"variants,omitempty"`
}

type ProductPage struct {
	Items    []Product `json:"items"`
	Total    int       `json:"total"`
	Page     int       `json:"page"`
	PageSize int       `json:"page_size"`
}
