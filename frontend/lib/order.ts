export const STORE = {
  phone: "573107800741",
  address: "Carrera 7 #18B-23, Galería, Valledupar",
  hours: "Lunes a sábado, 8:00 a. m. a 4:40 p. m.",
};

export type OrderLine = {
  id?: number;
  name: string;
  price: number;
  qty: number;
  price_6?: number | null;
  price_12?: number | null;
  code?: string;
  variant?: string;
  image?: string;
  min_qty?: number;
};

export type Delivery = {
  city: string;
  address: string;
  neighborhood: string;
  phone: string;
  notes?: string;
};

export type ReferenceGroup = {
  key: string;
  code: string;
  min: number;
  qty: number;
  lines: OrderLine[];
};

export function formatCOP(price: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(price);
}

export function unitPrice(line: {
  price: number;
  qty: number;
  price_6?: number | null;
  price_12?: number | null;
}) {
  if (line.qty >= 12 && line.price_12 != null) return line.price_12;
  if (line.qty >= 6 && line.price_6 != null) return line.price_6;
  return line.price;
}

export function orderTotal(lines: OrderLine[]) {
  return lines.reduce((sum, line) => sum + unitPrice(line) * line.qty, 0);
}

export function referenceGroups(lines: OrderLine[]): ReferenceGroup[] {
  const groups = new Map<string, ReferenceGroup>();
  const solo: ReferenceGroup[] = [];
  for (const line of lines) {
    const code = (line.code ?? "").trim();
    if (!code) {
      solo.push({
        key: `id:${line.name}:${solo.length}`,
        code: "",
        min: line.min_qty && line.min_qty > 0 ? line.min_qty : 1,
        qty: line.qty,
        lines: [line],
      });
      continue;
    }
    const key = code.toLowerCase();
    const current = groups.get(key);
    if (!current) {
      groups.set(key, {
        key,
        code,
        min: line.min_qty && line.min_qty > 0 ? line.min_qty : 1,
        qty: line.qty,
        lines: [line],
      });
      continue;
    }
    current.qty += line.qty;
    current.lines.push(line);
    if (line.min_qty && line.min_qty > current.min) current.min = line.min_qty;
  }
  const shared = [...groups.values()].filter((group) => group.lines.length > 1);
  const singles = [...groups.values()]
    .filter((group) => group.lines.length === 1)
    .map((group) => ({
      ...group,
      key: `solo:${group.key}`,
    }));
  return [...shared, ...singles, ...solo];
}

export function referenceComplete(lines: OrderLine[]) {
  return referenceGroups(lines).every((group) => group.qty >= group.min);
}

export function orderMessage(input: {
  lines: OrderLine[];
  fulfillment: "pickup" | "delivery";
  delivery?: Delivery;
}) {
  const lines = input.lines.filter((line) => line.qty > 0);
  const head =
    input.fulfillment === "pickup"
      ? ["Recoger en tienda", STORE.address, STORE.hours]
      : deliveryHead(input.delivery);
  return [
    "Pedido CVZ",
    ...head,
    "",
    ...lines.map((line) => {
      const unit = unitPrice(line);
      const label = line.variant ? `${line.name} (${line.variant})` : line.name;
      return `${label} x${line.qty} — ${formatCOP(unit * line.qty)}`;
    }),
    "",
    `Total: ${formatCOP(orderTotal(lines))}`,
  ].join("\n");
}

function deliveryHead(delivery?: Delivery) {
  const city = (delivery?.city ?? "").trim();
  const address = (delivery?.address ?? "").trim();
  const neighborhood = (delivery?.neighborhood ?? "").trim();
  const phone = (delivery?.phone ?? "").trim();
  const notes = (delivery?.notes ?? "").trim().slice(0, 200);
  const head = [
    "Domicilio",
    `Ciudad: ${city}`,
    `Dirección: ${address}`,
    `Barrio: ${neighborhood}`,
    `Teléfono: ${phone}`,
  ];
  if (notes) head.push(`Notas: ${notes}`);
  return head;
}

export function whatsappURL(message: string) {
  // shortcut: wa.me corta cerca de 2000 caracteres; si un pedido trae decenas de líneas, acortar el texto.
  return `https://wa.me/${STORE.phone}?text=${encodeURIComponent(message)}`;
}
