package service

import (
	"context"
	"net/url"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

const (
	storePhone   = "573107800741"
	storeAddress = "Carrera 7 #18B-23, Galería, Valledupar"
	storeHours   = "Lunes a sábado, 8:00 a. m. a 4:40 p. m."
)

type OrderStore interface {
	ProductsForOrder(ctx context.Context, ids []int64) ([]model.Product, error)
}

type OrderLine struct {
	ProductID  int64  `json:"product_id"`
	Quantity   int    `json:"quantity"`
	Variant    string `json:"variant,omitempty"`
	ShownPrice *int64 `json:"shown_price,omitempty"`
}

type OrderDelivery struct {
	City         string `json:"city"`
	Address      string `json:"address"`
	Neighborhood string `json:"neighborhood"`
	Phone        string `json:"phone"`
	Notes        string `json:"notes,omitempty"`
}

type OrderRequest struct {
	Lines       []OrderLine    `json:"lines"`
	Fulfillment string         `json:"fulfillment"`
	Delivery    *OrderDelivery `json:"delivery,omitempty"`
}

type Discrepancy struct {
	ProductID  int64  `json:"product_id"`
	Variant    string `json:"variant,omitempty"`
	Reason     string `json:"reason"`
	ShownPrice *int64 `json:"shown_price,omitempty"`
	Price      *int64 `json:"price,omitempty"`
}

type DiscrepancyError struct {
	Discrepancies []Discrepancy
}

func (e *DiscrepancyError) Error() string { return "El pedido cambió." }

type Order struct {
	store OrderStore
}

func NewOrder(store OrderStore) *Order {
	return &Order{store: store}
}

type builtLine struct {
	id       int64
	variant  string
	qty      int
	shown    []int64
	product  model.Product
	found    bool
	ready    bool
	groupQty int
}

func (s *Order) Build(ctx context.Context, in OrderRequest) (string, error) {
	// shortcut: 100 líneas por pedido; si un mensaje de WhatsApp no cabe, rechazar antes de armarlo.
	if len(in.Lines) == 0 {
		return "", &model.StatusError{Status: 400, Msg: "El pedido no tiene productos."}
	}
	if len(in.Lines) > 100 {
		return "", &model.StatusError{Status: 400, Msg: "El pedido tiene demasiados productos."}
	}
	lines, err := aggregate(in.Lines)
	if err != nil {
		return "", err
	}
	if err := checkFulfillment(in); err != nil {
		return "", err
	}
	ids := uniqueIDs(lines)
	rows, err := s.store.ProductsForOrder(ctx, ids)
	if err != nil {
		return "", err
	}
	byID := map[int64]model.Product{}
	for _, row := range rows {
		byID[row.ID] = row
	}
	var discrepancies []Discrepancy
	for i := range lines {
		product, ok := byID[lines[i].id]
		if !ok {
			discrepancies = append(discrepancies, Discrepancy{ProductID: lines[i].id, Variant: lines[i].variant, Reason: "missing"})
			continue
		}
		lines[i].product = product
		lines[i].found = true
		if !product.Available {
			discrepancies = append(discrepancies, Discrepancy{ProductID: lines[i].id, Variant: lines[i].variant, Reason: "unavailable"})
			continue
		}
		if lines[i].variant != "" && !variantOK(product.Variants, lines[i].variant) {
			discrepancies = append(discrepancies, Discrepancy{ProductID: lines[i].id, Variant: lines[i].variant, Reason: "variant"})
			continue
		}
		lines[i].ready = true
	}
	groups := codeGroups(lines)
	for i := range lines {
		if !lines[i].ready {
			continue
		}
		g := groups[groupKey(lines[i].product)]
		lines[i].groupQty = g.qty
		if g.qty < g.min {
			discrepancies = append(discrepancies, Discrepancy{ProductID: lines[i].id, Variant: lines[i].variant, Reason: "min"})
		}
		unit := tierPrice(lines[i].product, g.qty)
		for _, shown := range lines[i].shown {
			if shown == unit {
				continue
			}
			shownCopy := shown
			price := unit
			discrepancies = append(discrepancies, Discrepancy{
				ProductID:  lines[i].id,
				Variant:    lines[i].variant,
				Reason:     "price",
				ShownPrice: &shownCopy,
				Price:      &price,
			})
			break
		}
	}
	if len(discrepancies) > 0 {
		return "", &DiscrepancyError{Discrepancies: discrepancies}
	}
	return whatsappURL(orderText(lines, in)), nil
}

func aggregate(in []OrderLine) ([]builtLine, error) {
	index := map[string]int{}
	var lines []builtLine
	for _, line := range in {
		if line.ProductID < 1 {
			return nil, &model.StatusError{Status: 400, Msg: "El producto no es válido."}
		}
		if line.Quantity < 1 {
			return nil, &model.StatusError{Status: 400, Msg: "La cantidad tiene que ser mayor que cero."}
		}
		variant := strings.TrimSpace(line.Variant)
		key := strconv.FormatInt(line.ProductID, 10) + "\x00" + variant
		if i, ok := index[key]; ok {
			lines[i].qty += line.Quantity
			if line.ShownPrice != nil {
				lines[i].shown = append(lines[i].shown, *line.ShownPrice)
			}
			continue
		}
		built := builtLine{id: line.ProductID, variant: variant, qty: line.Quantity}
		if line.ShownPrice != nil {
			built.shown = []int64{*line.ShownPrice}
		}
		index[key] = len(lines)
		lines = append(lines, built)
	}
	return lines, nil
}

func checkFulfillment(in OrderRequest) error {
	switch in.Fulfillment {
	case "pickup":
		return nil
	case "delivery":
		if in.Delivery == nil || strings.TrimSpace(in.Delivery.City) == "" || strings.TrimSpace(in.Delivery.Address) == "" || strings.TrimSpace(in.Delivery.Neighborhood) == "" || strings.TrimSpace(in.Delivery.Phone) == "" {
			return &model.StatusError{Status: 400, Msg: "Completa la ciudad, la dirección, el barrio y el teléfono."}
		}
		return nil
	default:
		return &model.StatusError{Status: 400, Msg: "Elige recoger en tienda o domicilio."}
	}
}

func uniqueIDs(lines []builtLine) []int64 {
	seen := map[int64]struct{}{}
	var ids []int64
	for _, line := range lines {
		if _, ok := seen[line.id]; ok {
			continue
		}
		seen[line.id] = struct{}{}
		ids = append(ids, line.id)
	}
	return ids
}

func variantOK(variants []model.ProductVariant, name string) bool {
	for _, variant := range variants {
		if strings.TrimSpace(variant.Name) == name && variant.Available {
			return true
		}
	}
	return false
}

type qtyGroup struct {
	qty int
	min int
}

func codeGroups(lines []builtLine) map[string]qtyGroup {
	groups := map[string]qtyGroup{}
	for _, line := range lines {
		if !line.ready {
			continue
		}
		key := groupKey(line.product)
		g := groups[key]
		g.qty += line.qty
		min := line.product.MinQty
		if min < 1 {
			min = 1
		}
		if g.min == 0 || min > g.min {
			g.min = min
		}
		groups[key] = g
	}
	return groups
}

func groupKey(p model.Product) string {
	code := strings.ToLower(strings.TrimSpace(p.Code))
	if code != "" {
		return "c:" + code
	}
	return "p:" + strconv.FormatInt(p.ID, 10)
}

func tierPrice(p model.Product, qty int) int64 {
	if qty >= 12 && p.Price12 != nil {
		return *p.Price12
	}
	if qty >= 6 && p.Price6 != nil {
		return *p.Price6
	}
	return p.Price
}

func orderText(lines []builtLine, in OrderRequest) string {
	head := []string{"Recoger en tienda", storeAddress, storeHours}
	if in.Fulfillment == "delivery" {
		notes := strings.TrimSpace(in.Delivery.Notes)
		if utf8.RuneCountInString(notes) > 200 {
			notes = string([]rune(notes)[:200])
		}
		head = []string{
			"Domicilio",
			"Ciudad: " + strings.TrimSpace(in.Delivery.City),
			"Dirección: " + strings.TrimSpace(in.Delivery.Address),
			"Barrio: " + strings.TrimSpace(in.Delivery.Neighborhood),
			"Teléfono: " + strings.TrimSpace(in.Delivery.Phone),
		}
		if notes != "" {
			head = append(head, "Notas: "+notes)
		}
	}
	var total int64
	body := make([]string, 0, len(lines))
	for _, line := range lines {
		unit := tierPrice(line.product, line.groupQty)
		lineTotal := unit * int64(line.qty)
		total += lineTotal
		body = append(body, lineLabel(line)+" x"+strconv.Itoa(line.qty)+" — "+formatCOP(lineTotal))
	}
	parts := append([]string{"Pedido CVZ"}, head...)
	parts = append(parts, "")
	parts = append(parts, body...)
	parts = append(parts, "", "Total: "+formatCOP(total))
	return strings.Join(parts, "\n")
}

func lineLabel(line builtLine) string {
	bits := make([]string, 0, 3)
	if code := strings.TrimSpace(line.product.Code); code != "" {
		bits = append(bits, code)
	}
	bits = append(bits, line.product.Name)
	if line.variant != "" {
		bits = append(bits, line.variant)
	}
	return strings.Join(bits, " · ")
}

func formatCOP(n int64) string {
	sign := ""
	if n < 0 {
		sign = "-"
		n = -n
	}
	raw := strconv.FormatInt(n, 10)
	var b strings.Builder
	for i, r := range raw {
		if i > 0 && (len(raw)-i)%3 == 0 {
			b.WriteByte('.')
		}
		b.WriteRune(r)
	}
	return sign + "$\u00a0" + b.String()
}

func whatsappURL(message string) string {
	return "https://wa.me/" + storePhone + "?text=" + strings.ReplaceAll(url.QueryEscape(message), "+", "%20")
}
