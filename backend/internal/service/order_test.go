package service

import (
	"context"
	"errors"
	"net/url"
	"strings"
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/cache"
	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

func TestWhatsAppUsesDBTiersNotCache(t *testing.T) {
	p6 := int64(800)
	p12 := int64(700)
	fresh := tint(1000, &p6, &p12)
	stale6 := int64(1)
	stale := tint(100, &stale6, &p12)
	mem := cache.NewMem()
	c := cache.New(mem)
	key := cache.ProductSlugKey("tinte")
	if _, err := cache.GetOrLoad(context.Background(), c, key, cache.ProductOptions(), func(context.Context) (model.Product, error) {
		return stale, nil
	}); err != nil {
		t.Fatal(err)
	}
	cached, err := cache.GetOrLoad(context.Background(), c, key, cache.ProductOptions(), func(context.Context) (model.Product, error) {
		t.Fatal("el cache no debía ir a la base")
		return model.Product{}, nil
	})
	if err != nil || cached.Price != 100 || cached.Price6 == nil || *cached.Price6 != 1 {
		t.Fatalf("cache %+v %v", cached, err)
	}

	store := &orderRows{rows: []model.Product{fresh}}
	svc := NewOrder(store)
	base := int64(1000)
	_, err = svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "cash",
		Fulfillment:  "pickup",
		Lines: []OrderLine{
			{ProductID: 1, Quantity: 4, Variant: "Rojo", ShownPrice: &base},
			{ProductID: 1, Quantity: 2, Variant: "Azul", ShownPrice: &base},
		},
	})
	var disc *DiscrepancyError
	if !errors.As(err, &disc) {
		t.Fatal(err)
	}
	if store.calls != 1 {
		t.Fatalf("consultas %d", store.calls)
	}
	if !priceIs(disc, 800) {
		t.Fatalf("tramo 6: %+v", disc.Discrepancies)
	}

	okPrice := int64(800)
	link, err := svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "cash",
		Fulfillment:  "pickup",
		Lines: []OrderLine{
			{ProductID: 1, Quantity: 4, Variant: "Rojo", ShownPrice: &okPrice},
			{ProductID: 1, Quantity: 2, Variant: "Azul", ShownPrice: &okPrice},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(messageOf(t, link), "4.800") {
		t.Fatalf("total %s", messageOf(t, link))
	}

	_, err = svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "cash",
		Fulfillment:  "pickup",
		Lines: []OrderLine{
			{ProductID: 1, Quantity: 6, Variant: "Rojo", ShownPrice: &okPrice},
			{ProductID: 1, Quantity: 6, Variant: "Azul", ShownPrice: &okPrice},
		},
	})
	if !errors.As(err, &disc) || !priceIs(disc, 700) {
		t.Fatalf("tramo 12: %v", err)
	}

	tier12 := int64(700)
	link, err = svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "cash",
		Fulfillment:  "pickup",
		Lines: []OrderLine{
			{ProductID: 1, Quantity: 3, Variant: "Rojo", ShownPrice: &tier12},
			{ProductID: 1, Quantity: 3, Variant: "Rojo", ShownPrice: &tier12},
			{ProductID: 1, Quantity: 6, Variant: "Azul", ShownPrice: &tier12},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	msg12 := messageOf(t, link)
	if strings.Contains(msg12, "Rojo x3") || !strings.Contains(msg12, "Rojo x6") || !strings.Contains(msg12, "8.400") {
		t.Fatalf("total 12 %s", msg12)
	}

	live := tint(2000, nil, nil)
	store.rows = []model.Product{live}
	shown := int64(2000)
	link, err = svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "cash",
		Fulfillment:  "pickup",
		Lines:        []OrderLine{{ProductID: 1, Quantity: 2, ShownPrice: &shown}},
	})
	if err != nil {
		t.Fatal(err)
	}
	msg := messageOf(t, link)
	if strings.Contains(msg, "200") && !strings.Contains(msg, "4.000") {
		t.Fatalf("usó el cache: %s", msg)
	}
	if !strings.Contains(msg, "4.000") {
		t.Fatalf("total vivo %s", msg)
	}
}

func TestTransferNeedsMillionAndInvoice(t *testing.T) {
	store := &orderRows{rows: []model.Product{tint(500_000, nil, nil)}}
	svc := NewOrder(store)
	shown := int64(500_000)
	_, err := svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "transfer",
		Fulfillment:  "pickup",
		Lines:        []OrderLine{{ProductID: 1, Quantity: 2, ShownPrice: &shown}},
	})
	var status *model.StatusError
	if !errors.As(err, &status) || status.Status != 400 {
		t.Fatalf("bajo el millón: %v", err)
	}
	if !strings.Contains(status.Msg, "1.000.000") {
		t.Fatalf("mensaje %s", status.Msg)
	}

	store.rows = []model.Product{tint(600_000, nil, nil)}
	shown = 600_000
	link, err := svc.Build(context.Background(), OrderRequest{
		CustomerName: "Ana",
		Payment:      "transfer",
		Fulfillment:  "pickup",
		Invoice: &OrderInvoice{
			Name: "Ana Pérez", Cc: "123", Phone: "300", Email: "ana@cvz.co",
			Address: "Calle 1", City: "Valledupar",
		},
		Lines: []OrderLine{{ProductID: 1, Quantity: 2, ShownPrice: &shown}},
	})
	if err != nil {
		t.Fatal(err)
	}
	msg := messageOf(t, link)
	for _, want := range []string{"*PEDIDO*", "*Cliente*", "Ana", "*Pago*", "Transferencia", "*Facturación electrónica*", "ana@cvz.co", "*Entrega*", "Recoger en tienda", "*Productos*", "*Total:*"} {
		if !strings.Contains(msg, want) {
			t.Fatalf("falta %q en %s", want, msg)
		}
	}
}

func tint(price int64, p6, p12 *int64) model.Product {
	return model.Product{
		ID: 1, Name: "Tinte", Slug: "tinte", Code: "T1", Price: price, Price6: p6, Price12: p12,
		Available: true, Active: true, MinQty: 1,
		Variants: []model.ProductVariant{
			{ID: 1, Name: "Rojo", Available: true},
			{ID: 2, Name: "Azul", Available: true},
		},
	}
}

func priceIs(err *DiscrepancyError, want int64) bool {
	if err == nil {
		return false
	}
	for _, d := range err.Discrepancies {
		if d.Reason == "price" && d.Price != nil && *d.Price == want {
			return true
		}
	}
	return false
}

func messageOf(t *testing.T, link string) string {
	t.Helper()
	const prefix = "https://wa.me/" + storePhone + "?text="
	if !strings.HasPrefix(link, prefix) {
		t.Fatalf("url %s", link)
	}
	msg, err := url.QueryUnescape(strings.TrimPrefix(link, prefix))
	if err != nil {
		t.Fatal(err)
	}
	return msg
}

type orderRows struct {
	rows  []model.Product
	calls int
}

func (s *orderRows) ProductsForOrder(context.Context, []int64) ([]model.Product, error) {
	s.calls++
	return s.rows, nil
}
