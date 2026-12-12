import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCOP, orderMessage, orderTotal } from "./order.ts";

test("el total multiplica precio por cantidad", () => {
  assert.equal(
    orderTotal([
      { name: "Cuaderno", price: 4200, qty: 2 },
      { name: "Martillo", price: 18900, qty: 1 },
    ]),
    27300,
  );
});

test("recoger nombra la tienda y domicilio usa la dirección escrita", () => {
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
    address: "  Calle 12  ",
  });
  assert.match(delivery, /Domicilio: Calle 12/);
  assert.doesNotMatch(delivery, /Recoger en tienda/);
});
