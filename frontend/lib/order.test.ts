import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCOP, orderMessage, orderTotal, referenceComplete, referenceGroups, unitPrice } from "./order.ts";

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
});

test("el mínimo de la referencia suma variaciones", () => {
  const lines = [
    { name: "Tinte", code: "T1", variant: "Rojo", price: 1000, qty: 2, min_qty: 6 },
    { name: "Tinte", code: "T1", variant: "Azul", price: 1000, qty: 2, min_qty: 6 },
    { name: "Tinte", code: "T1", variant: "Amarillo", price: 1000, qty: 2, min_qty: 6 },
  ];
  const groups = referenceGroups(lines);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].qty, 6);
  assert.equal(groups[0].min, 6);
  assert.equal(referenceComplete(lines), true);
  assert.equal(referenceComplete(lines.slice(0, 2)), false);
});

test("recoger nombra la tienda y domicilio usa los campos escritos", () => {
  const lines = [{ name: "Cuaderno", price: 4200, qty: 2, variant: "Rayado" }];
  const pickup = orderMessage({ lines, fulfillment: "pickup" });
  assert.match(pickup, /Recoger en tienda/);
  assert.match(pickup, /Cuaderno \(Rayado\) x2/);
  assert.ok(pickup.includes(formatCOP(8400)));

  const delivery = orderMessage({
    lines,
    fulfillment: "delivery",
    delivery: {
      city: "Valledupar",
      address: "Calle 12",
      neighborhood: "Centro",
      phone: "3001234567",
    },
  });
  assert.match(delivery, /Domicilio/);
  assert.doesNotMatch(delivery, /Recoger en tienda/);
});
