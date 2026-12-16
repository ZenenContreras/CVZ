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
  available?: boolean;
};

export type CartSyncLine = OrderLine & {
  id: number;
  slug: string;
  variant_id?: number;
};

export type CartCatalogProduct = {
  id: number;
  name: string;
  slug: string;
  price: number;
  price_6: number | null;
  price_12: number | null;
  available: boolean;
  code: string;
  image: string;
  min_qty: number;
  variants?: { id: number; name: string; image: string; available: boolean }[];
};

export type CartSyncResult = {
  lines: CartSyncLine[];
  removed: string[];
};

export type Delivery = {
  city: string;
  address: string;
  neighborhood: string;
  phone: string;
  notes?: string;
};

export type Invoice = {
  name: string;
  cc: string;
  phone: string;
  email: string;
  address: string;
  city: string;
};

export const TRANSFER_MIN_TOTAL = 1_000_000;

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

export function lineLabel(line: { name: string; code?: string; variant?: string }) {
  return [line.code?.trim(), line.name, line.variant?.trim()].filter(Boolean).join(" · ");
}

export function variantSlug(name: string) {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function variantPath(slug: string, name?: string) {
  const part = name ? variantSlug(name) : "";
  return part ? `/p/${slug}/${part}` : `/p/${slug}`;
}

export function pricingQty(line: OrderLine, lines: OrderLine[]) {
  const code = (line.code ?? "").trim().toLowerCase();
  if (code) {
    return lines
      .filter((item) => (item.code ?? "").trim().toLowerCase() === code)
      .reduce((sum, item) => sum + item.qty, 0);
  }
  if (line.id != null) {
    return lines.filter((item) => item.id === line.id).reduce((sum, item) => sum + item.qty, 0);
  }
  return line.qty;
}

export function unitPrice(
  line: {
    price: number;
    qty: number;
    price_6?: number | null;
    price_12?: number | null;
  },
  qty = line.qty,
) {
  if (qty >= 12 && line.price_12 != null) return line.price_12;
  if (qty >= 6 && line.price_6 != null) return line.price_6;
  return line.price;
}

export function orderTotal(lines: OrderLine[]) {
  return lines.reduce((sum, line) => sum + unitPrice(line, pricingQty(line, lines)) * line.qty, 0);
}

export function referenceGroups(lines: OrderLine[]): ReferenceGroup[] {
  const groups = new Map<string, ReferenceGroup>();
  for (const line of lines) {
    const code = (line.code ?? "").trim();
    const key = code ? `c:${code.toLowerCase()}` : `p:${line.id ?? line.name}`;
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
  return [...shared, ...singles];
}

export function nextTierHint(line: {
  qty: number;
  price: number;
  price_6?: number | null;
  price_12?: number | null;
}) {
  if (line.price_6 != null && line.qty < 6 && line.price_6 < line.price) {
    return { more: 6 - line.qty, price: line.price_6 };
  }
  if (line.price_12 != null && line.qty < 12 && line.price_12 < unitPrice(line, line.qty)) {
    return { more: 12 - line.qty, price: line.price_12 };
  }
  return null;
}

export function syncCartLines(
  lines: CartSyncLine[],
  requestedIds: number[],
  products: CartCatalogProduct[],
): CartSyncResult | null {
  const asked = new Set(requestedIds);
  const byID = new Map(products.map((product) => [product.id, product]));
  const next: CartSyncLine[] = [];
  const removed: string[] = [];
  let changed = false;

  for (const line of lines) {
    if (!asked.has(line.id)) {
      next.push(line);
      continue;
    }
    const product = byID.get(line.id);
    if (!product) {
      removed.push(lineLabel(line));
      changed = true;
      continue;
    }
    const variantId = line.variant_id ?? 0;
    let variantName = line.variant ?? "";
    let image = product.image || "";
    let available = product.available;
    if (variantId) {
      const variant = (product.variants ?? []).find((item) => item.id === variantId);
      if (!variant) {
        removed.push(lineLabel(line));
        changed = true;
        continue;
      }
      variantName = variant.name;
      image = variant.image || product.image || "";
      available = product.available && variant.available;
    }
    const min = product.min_qty > 0 ? product.min_qty : 1;
    const patched: CartSyncLine = {
      ...line,
      name: product.name,
      slug: product.slug,
      price: product.price,
      price_6: product.price_6,
      price_12: product.price_12,
      code: product.code || "",
      image,
      min_qty: min,
      variant: variantName,
      available,
    };
    if (
      patched.name !== line.name ||
      patched.slug !== line.slug ||
      patched.price !== line.price ||
      (patched.price_6 ?? null) !== (line.price_6 ?? null) ||
      (patched.price_12 ?? null) !== (line.price_12 ?? null) ||
      (patched.code ?? "") !== (line.code ?? "") ||
      (patched.image ?? "") !== (line.image ?? "") ||
      (patched.min_qty ?? 1) !== (line.min_qty ?? 1) ||
      (patched.variant ?? "") !== (line.variant ?? "") ||
      (patched.available ?? true) !== (line.available ?? true)
    ) {
      changed = true;
    }
    next.push(patched);
  }

  if (!changed) return null;
  return { lines: next, removed };
}

export function referenceComplete(lines: OrderLine[]) {
  return referenceGroups(lines).every((group) => group.qty >= group.min);
}

export function orderMessage(input: {
  lines: OrderLine[];
  customerName: string;
  payment: "cash" | "transfer";
  invoice?: Invoice;
  fulfillment: "pickup" | "delivery";
  delivery?: Delivery;
}) {
  const lines = input.lines.filter((line) => line.qty > 0);
  const parts = [
    "*PEDIDO*",
    "Cacharrería y Variedades Zuluaga",
    "",
    "*Cliente*",
    input.customerName.trim(),
    "",
    "*Pago*",
    input.payment === "transfer" ? "Transferencia" : "Efectivo",
  ];
  if (input.payment === "transfer" && input.invoice) {
    const inv = input.invoice;
    parts.push(
      "",
      "*Facturación electrónica*",
      `Nombre: ${inv.name.trim()}`,
      `Cc: ${inv.cc.trim()}`,
      `Número de teléfono: ${inv.phone.trim()}`,
      `Correo: ${inv.email.trim()}`,
      `Dirección: ${inv.address.trim()}`,
      `Ciudad: ${inv.city.trim()}`,
    );
  }
  parts.push("", "*Entrega*", ...deliveryHead(input.fulfillment, input.delivery), "", "*Productos*");
  for (const line of lines) {
    const unit = unitPrice(line, pricingQty(line, lines));
    parts.push(`${lineLabel(line)} x${line.qty} — *${formatCOP(unit * line.qty)}*`);
  }
  parts.push("", `*Total:* *${formatCOP(orderTotal(lines))}*`);
  return parts.join("\n");
}

function deliveryHead(fulfillment: "pickup" | "delivery", delivery?: Delivery) {
  if (fulfillment === "pickup") {
    return ["Recoger en tienda", STORE.address, STORE.hours];
  }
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
