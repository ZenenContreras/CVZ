package service

import (
	"context"
	"log"
	"net/url"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

const (
	storePhone       = "573107800741"
	storeName        = "Cacharrería y Variedades Zuluaga"
	storeAddress     = "Carrera 7 #18B-23, Galería, Valledupar"
	storeHours       = "Lunes a sábado, 8:00 a. m. a 4:40 p. m."
	transferMinTotal = int64(1_000_000)
	maxFieldRunes    = 120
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

type OrderInvoice struct {
	Name    string `json:"name"`
	Cc      string `json:"cc"`
	Phone   string `json:"phone"`
	Email   string `json:"email"`
	Address string `json:"address"`
	City    string `json:"city"`
}

type OrderRequest struct {
	Lines        []OrderLine    `json:"lines"`
	CustomerName string         `json:"customer_name"`
	Payment      string         `json:"payment"`
	Invoice      *OrderInvoice  `json:"invoice,omitempty"`
	Fulfillment  string         `json:"fulfillment"`
	Delivery     *OrderDelivery `json:"delivery,omitempty"`
	Visitor      string         `json:"visitor,omitempty"`
}

type SavedLine struct {
	ProductID int64  `json:"product_id"`
	Name      string `json:"name"`
	Qty       int    `json:"qty"`
	UnitPrice int64  `json:"unit_price"`
}

type SavedOrder struct {
	Total       int64       `json:"total"`
	Payment     string      `json:"payment"`
	Fulfillment string      `json:"fulfillment"`
	Visitor     string      `json:"visitor,omitempty"`
	Lines       []SavedLine `json:"lines"`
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
	save  func(context.Context, SavedOrder) error
}

func NewOrder(store OrderStore) *Order {
	return &Order{store: store}
}

func (s *Order) SaveWith(save func(context.Context, SavedOrder) error) {
	s.save = save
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
	if err := checkCustomer(in); err != nil {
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
	total := orderSum(lines)
	if err := checkPayment(in, total); err != nil {
		return "", err
	}
	if s.save != nil {
		if err := s.save(ctx, savedFrom(lines, in, total)); err != nil {
			log.Printf("pedido: %v", err)
		}
	}
	return whatsappURL(orderText(lines, in, total)), nil
}

func savedFrom(lines []builtLine, in OrderRequest, total int64) SavedOrder {
	rec := SavedOrder{
		Total:       total,
		Payment:     in.Payment,
		Fulfillment: in.Fulfillment,
		Lines:       make([]SavedLine, 0, len(lines)),
	}
	if visitorOK(in.Visitor) {
		rec.Visitor = in.Visitor
	}
	for _, line := range lines {
		rec.Lines = append(rec.Lines, SavedLine{
			ProductID: line.id,
			Name:      line.product.Name,
			Qty:       line.qty,
			UnitPrice: tierPrice(line.product, line.groupQty),
		})
	}
	return rec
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

func checkCustomer(in OrderRequest) error {
	name := strings.TrimSpace(in.CustomerName)
	if name == "" {
		return &model.StatusError{Status: 400, Msg: "Escribe tu nombre."}
	}
	if utf8.RuneCountInString(name) > maxFieldRunes {
		return &model.StatusError{Status: 400, Msg: "El nombre es demasiado largo."}
	}
	return nil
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

func checkPayment(in OrderRequest, total int64) error {
	switch in.Payment {
	case "cash":
		return nil
	case "transfer":
		if total <= transferMinTotal {
			return &model.StatusError{Status: 400, Msg: "La transferencia es para pedidos de más de $1.000.000."}
		}
		return checkInvoice(in.Invoice)
	default:
		return &model.StatusError{Status: 400, Msg: "Elige efectivo o transferencia."}
	}
}

func checkInvoice(inv *OrderInvoice) error {
	if inv == nil {
		return &model.StatusError{Status: 400, Msg: "Completa los datos de facturación electrónica."}
	}
	name := strings.TrimSpace(inv.Name)
	cc := strings.TrimSpace(inv.Cc)
	phone := strings.TrimSpace(inv.Phone)
	email := strings.TrimSpace(inv.Email)
	address := strings.TrimSpace(inv.Address)
	city := strings.TrimSpace(inv.City)
	if name == "" || cc == "" || phone == "" || email == "" || address == "" || city == "" {
		return &model.StatusError{Status: 400, Msg: "Completa los datos de facturación electrónica."}
	}
	if !strings.Contains(email, "@") {
		return &model.StatusError{Status: 400, Msg: "El correo de facturación no es válido."}
	}
	for _, field := range []string{name, cc, phone, email, address, city} {
		if utf8.RuneCountInString(field) > maxFieldRunes {
			return &model.StatusError{Status: 400, Msg: "Un dato de facturación es demasiado largo."}
		}
	}
	return nil
}

func orderSum(lines []builtLine) int64 {
	var total int64
	for _, line := range lines {
		total += tierPrice(line.product, line.groupQty) * int64(line.qty)
	}
	return total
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

func orderText(lines []builtLine, in OrderRequest, total int64) string {
	parts := []string{
		"*PEDIDO*",
		storeName,
		"",
		"*Cliente*",
		strings.TrimSpace(in.CustomerName),
		"",
		"*Pago*",
		paymentLabel(in.Payment),
	}
	if in.Payment == "transfer" && in.Invoice != nil {
		parts = append(parts, "", "*Facturación electrónica*",
			"Nombre: "+strings.TrimSpace(in.Invoice.Name),
			"Cc: "+strings.TrimSpace(in.Invoice.Cc),
			"Número de teléfono: "+strings.TrimSpace(in.Invoice.Phone),
			"Correo: "+strings.TrimSpace(in.Invoice.Email),
			"Dirección: "+strings.TrimSpace(in.Invoice.Address),
			"Ciudad: "+strings.TrimSpace(in.Invoice.City),
		)
	}
	parts = append(parts, "", "*Entrega*")
	parts = append(parts, deliveryLines(in)...)
	parts = append(parts, "", "*Productos*")
	for _, line := range lines {
		lineTotal := tierPrice(line.product, line.groupQty) * int64(line.qty)
		parts = append(parts, lineLabel(line)+" x"+strconv.Itoa(line.qty)+" — *"+formatCOP(lineTotal)+"*")
	}
	parts = append(parts, "", "*Total:* *"+formatCOP(total)+"*")
	return strings.Join(parts, "\n")
}

func paymentLabel(payment string) string {
	if payment == "transfer" {
		return "Transferencia"
	}
	return "Efectivo"
}

func deliveryLines(in OrderRequest) []string {
	if in.Fulfillment != "delivery" {
		return []string{"Recoger en tienda", storeAddress, storeHours}
	}
	notes := strings.TrimSpace(in.Delivery.Notes)
	if utf8.RuneCountInString(notes) > 200 {
		notes = string([]rune(notes)[:200])
	}
	lines := []string{
		"Domicilio",
		"Ciudad: " + strings.TrimSpace(in.Delivery.City),
		"Dirección: " + strings.TrimSpace(in.Delivery.Address),
		"Barrio: " + strings.TrimSpace(in.Delivery.Neighborhood),
		"Teléfono: " + strings.TrimSpace(in.Delivery.Phone),
	}
	if notes != "" {
		lines = append(lines, "Notas: "+notes)
	}
	return lines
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
