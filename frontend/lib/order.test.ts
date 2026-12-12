import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCOP, orderMessage, orderTotal, unitPrice } from "./order.ts";

test("el total multiplica precio por cantidad", () => {
  assert.equal(
    orderTotal([
      { name: "Cuaderno", price: 4200, qty: 2 },
      { name: "Martillo", price: 18900, qty: 1 },
    ]),
    27300,
  );
});

test("unitPrice usa el escalón según la cantidad", () => {
  const line = { price: 1000, price_6: 900, price_12: 800, qty: 1 };
  assert.equal(unitPrice({ ...line, qty: 1 }), 1000);
  assert.equal(unitPrice({ ...line, qty: 6 }), 900);
  assert.equal(unitPrice({ ...line, qty: 12 }), 800);
  assert.equal(unitPrice({ price: 1000, price_6: 900, qty: 12 }), 900);
});

test("el total aplica el escalón de 6 y 12", () => {
  assert.equal(orderTotal([{ name: "Vaso", price: 1000, price_6: 900, price_12: 800, qty: 12 }]), 9600);
});

test("recoger nombra la tienda y domicilio usa los campos escritos", () => {
  const lines = [{ name: "Cuaderno", price: 4200, qty: 2 }];
  const pickup = orderMessage({ lines, fulfillment: "pickup" });
  assert.match(pickup, /Recoger en tienda/);
  assert.match(pickup, /Carrera 7 #18B-23, Galería, Valledupar/);
  assert.match(pickup, /4:40/);
  assert.match(pickup, /Cuaderno x2/);
  assert.ok(pickup.includes(formatCOP(8400)));

  const delivery = orderMessage({
    lines,
    fulfillment: "delivery",
    delivery: {
      city: "Valledupar",
      address: "  Calle 12  ",
      neighborhood: "Centro",
      phone: "3001234567",
      notes: "Timbre roto",
    },
  });
  assert.match(delivery, /Domicilio/);
  assert.match(delivery, /Ciudad: Valledupar/);
  assert.match(delivery, /Dirección: Calle 12/);
  assert.match(delivery, /Barrio: Centro/);
  assert.match(delivery, /Teléfono: 3001234567/);
  assert.match(delivery, /Notas: Timbre roto/);
  assert.doesNotMatch(delivery, /Recoger en tienda/);
});
