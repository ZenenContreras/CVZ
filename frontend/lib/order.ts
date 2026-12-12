export const STORE = {
  phone: "573107800741",
  address: "Carrera 7 #18B-23, Galería, Valledupar",
  hours: "Lunes a sábado, 8:00 a. m. a 4:40 p. m.",
};

export type OrderLine = {
  name: string;
  price: number;
  qty: number;
};

export type Delivery = {
  city: string;
  address: string;
  neighborhood: string;
  phone: string;
  notes?: string;
};

export function formatCOP(price: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(price);
}

export function orderTotal(lines: OrderLine[]) {
  return lines.reduce((sum, line) => sum + line.price * line.qty, 0);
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
    ...lines.map((line) => `${line.name} x${line.qty} — ${formatCOP(line.price * line.qty)}`),
    "",
    `Total: ${formatCOP(orderTotal(lines))}`,
  ].join("\n");
}

function deliveryHead(delivery?: Delivery) {
  const city = (delivery?.city ?? "").trim();
  const address = (delivery?.address ?? "").trim();
  const neighborhood = (delivery?.neighborhood ?? "").trim();
  const phone = (delivery?.phone ?? "").trim();
  const notes = (delivery?.notes ?? "").trim();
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
