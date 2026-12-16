import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatCOP,
  lineLabel,
  nextTierHint,
  syncCartLines,
  variantPath,
  variantSlug,
  orderMessage,
  orderTotal,
  referenceComplete,
  referenceGroups,
  unitPrice,
  type CartCatalogProduct,
  type CartSyncLine,
} from "./order.ts";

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

test("nextTierHint apunta al siguiente escalón que baja el precio", () => {
  const line = { price: 1000, price_6: 900, price_12: 800, qty: 2 };
  assert.deepEqual(nextTierHint(line), { more: 4, price: 900 });
  assert.deepEqual(nextTierHint({ ...line, qty: 6 }), { more: 6, price: 800 });
  assert.equal(nextTierHint({ ...line, qty: 12 }), null);
});

test("el descuento de 6 suma variaciones del mismo código", () => {
  const lines = [
    { name: "Tinte", code: "T1", variant: "Rojo", price: 1000, price_6: 900, qty: 3 },
    { name: "Tinte", code: "T1", variant: "Azul", price: 1000, price_6: 900, qty: 3 },
  ];
  assert.equal(orderTotal(lines), 5400);
  assert.equal(unitPrice(lines[0], 6), 900);
});

test("lineLabel une código nombre y variación", () => {
  assert.equal(lineLabel({ name: "Tinte", code: "T1", variant: "Rojo" }), "T1 · Tinte · Rojo");
  assert.equal(lineLabel({ name: "Tinte" }), "Tinte");
});

test("variantSlug deja el nombre en la ruta", () => {
  assert.equal(variantSlug("Azul claro"), "azul-claro");
  assert.equal(variantPath("tinte", "Rojo"), "/p/tinte/rojo");
});

test("recoger nombra la tienda y domicilio usa los campos escritos", () => {
  const lines = [{ name: "Cuaderno", price: 4200, qty: 2, variant: "Rayado" }];
  const pickup = orderMessage({
    lines,
    customerName: "Ana",
    payment: "cash",
    fulfillment: "pickup",
  });
  assert.match(pickup, /\*PEDIDO\*/);
  assert.match(pickup, /\*Cliente\*/);
  assert.match(pickup, /Ana/);
  assert.match(pickup, /Efectivo/);
  assert.match(pickup, /Recoger en tienda/);
  assert.match(pickup, /Cuaderno · Rayado x2/);
  assert.ok(pickup.includes(formatCOP(8400)));

  const delivery = orderMessage({
    lines,
    customerName: "Ana",
    payment: "cash",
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

function cartLine(partial: Partial<CartSyncLine> & Pick<CartSyncLine, "id" | "name" | "slug">): CartSyncLine {
  return {
    price: 1000,
    qty: 2,
    ...partial,
  };
}

function catalog(partial: Partial<CartCatalogProduct> & Pick<CartCatalogProduct, "id" | "name" | "slug">): CartCatalogProduct {
  return {
    price: 1000,
    price_6: null,
    price_12: null,
    available: true,
    code: "",
    image: "",
    min_qty: 1,
    ...partial,
  };
}

test("syncCartLines actualiza el precio de lista", () => {
  const line = cartLine({ id: 1, name: "Tinte", slug: "tinte", price: 1000 });
  const result = syncCartLines([line], [1], [catalog({ id: 1, name: "Tinte", slug: "tinte", price: 800 })]);
  assert.equal(result?.lines[0].price, 800);
  assert.equal(result?.lines[0].qty, 2);
  assert.deepEqual(result?.removed, []);
});

test("syncCartLines hace aparecer el escalón de 6 y el aviso", () => {
  const line = cartLine({ id: 1, name: "Tinte", slug: "tinte", price: 1000, qty: 2 });
  const result = syncCartLines(
    [line],
    [1],
    [catalog({ id: 1, name: "Tinte", slug: "tinte", price: 1000, price_6: 800 })],
  );
  assert.equal(result?.lines[0].price_6, 800);
  assert.deepEqual(nextTierHint({ ...result!.lines[0], qty: 2 }), { more: 4, price: 800 });
});

test("syncCartLines cambia o quita el escalón de 6", () => {
  const line = cartLine({ id: 1, name: "Tinte", slug: "tinte", price: 1000, price_6: 900, qty: 2 });
  const changed = syncCartLines(
    [line],
    [1],
    [catalog({ id: 1, name: "Tinte", slug: "tinte", price: 1000, price_6: 800 })],
  );
  assert.equal(changed?.lines[0].price_6, 800);
  const cleared = syncCartLines(
    [line],
    [1],
    [catalog({ id: 1, name: "Tinte", slug: "tinte", price: 1000, price_6: null })],
  );
  assert.equal(cleared?.lines[0].price_6, null);
  assert.equal(nextTierHint({ ...cleared!.lines[0], qty: 2 }), null);
});

test("syncCartLines hace aparecer el escalón de 12", () => {
  const line = cartLine({
    id: 1,
    name: "Tinte",
    slug: "tinte",
    price: 1000,
    price_6: 900,
    qty: 6,
  });
  const result = syncCartLines(
    [line],
    [1],
    [catalog({ id: 1, name: "Tinte", slug: "tinte", price: 1000, price_6: 900, price_12: 700 })],
  );
  assert.equal(result?.lines[0].price_12, 700);
  assert.deepEqual(nextTierHint({ ...result!.lines[0], qty: 6 }), { more: 6, price: 700 });
});

test("syncCartLines actualiza nombre slug código mínimo y foto", () => {
  const line = cartLine({
    id: 1,
    name: "Viejo",
    slug: "viejo",
    code: "A",
    image: "/a.webp",
    min_qty: 1,
  });
  const result = syncCartLines(
    [line],
    [1],
    [
      catalog({
        id: 1,
        name: "Nuevo",
        slug: "nuevo",
        code: "B",
        image: "/b.webp",
        min_qty: 6,
      }),
    ],
  );
  assert.equal(result?.lines[0].name, "Nuevo");
  assert.equal(result?.lines[0].slug, "nuevo");
  assert.equal(result?.lines[0].code, "B");
  assert.equal(result?.lines[0].image, "/b.webp");
  assert.equal(result?.lines[0].min_qty, 6);
});

test("syncCartLines usa la foto de la variación o la del producto", () => {
  const line = cartLine({
    id: 1,
    name: "Tinte",
    slug: "tinte",
    variant: "Rojo",
    variant_id: 10,
    image: "/old.webp",
  });
  const withVariantImage = syncCartLines(
    [line],
    [1],
    [
      catalog({
        id: 1,
        name: "Tinte",
        slug: "tinte",
        image: "/p.webp",
        variants: [{ id: 10, name: "Rojo", image: "/v.webp", available: true }],
      }),
    ],
  );
  assert.equal(withVariantImage?.lines[0].image, "/v.webp");
  const fallback = syncCartLines(
    [line],
    [1],
    [
      catalog({
        id: 1,
        name: "Tinte",
        slug: "tinte",
        image: "/p.webp",
        variants: [{ id: 10, name: "Rojo", image: "", available: true }],
      }),
    ],
  );
  assert.equal(fallback?.lines[0].image, "/p.webp");
});

test("syncCartLines actualiza el nombre de la variación", () => {
  const line = cartLine({
    id: 1,
    name: "Tinte",
    slug: "tinte",
    variant: "Rojo",
    variant_id: 10,
  });
  const result = syncCartLines(
    [line],
    [1],
    [
      catalog({
        id: 1,
        name: "Tinte",
        slug: "tinte",
        variants: [{ id: 10, name: "Rojo intenso", image: "", available: true }],
      }),
    ],
  );
  assert.equal(result?.lines[0].variant, "Rojo intenso");
  assert.equal(result?.lines[0].variant_id, 10);
});

test("syncCartLines marca agotado el producto o la variación", () => {
  const plain = cartLine({ id: 1, name: "Tinte", slug: "tinte" });
  const sold = syncCartLines(
    [plain],
    [1],
    [catalog({ id: 1, name: "Tinte", slug: "tinte", available: false })],
  );
  assert.equal(sold?.lines[0].available, false);
  assert.equal(sold?.lines.length, 1);

  const withVariant = cartLine({
    id: 1,
    name: "Tinte",
    slug: "tinte",
    variant: "Rojo",
    variant_id: 10,
  });
  const variantSold = syncCartLines(
    [withVariant],
    [1],
    [
      catalog({
        id: 1,
        name: "Tinte",
        slug: "tinte",
        available: true,
        variants: [{ id: 10, name: "Rojo", image: "", available: false }],
      }),
    ],
  );
  assert.equal(variantSold?.lines[0].available, false);
});

test("syncCartLines quita el producto borrado o inactivo", () => {
  const lines = [
    cartLine({ id: 1, name: "Tinte", slug: "tinte", code: "T1" }),
    cartLine({ id: 2, name: "Brocha", slug: "brocha" }),
  ];
  const result = syncCartLines(lines, [1, 2], [catalog({ id: 2, name: "Brocha", slug: "brocha" })]);
  assert.equal(result?.lines.length, 1);
  assert.equal(result?.lines[0].id, 2);
  assert.deepEqual(result?.removed, ["T1 · Tinte"]);
});

test("syncCartLines quita la variación borrada y deja la otra", () => {
  const lines = [
    cartLine({ id: 1, name: "Tinte", slug: "tinte", variant: "Rojo", variant_id: 10 }),
    cartLine({ id: 1, name: "Tinte", slug: "tinte", variant: "Azul", variant_id: 11 }),
  ];
  const result = syncCartLines(
    lines,
    [1],
    [
      catalog({
        id: 1,
        name: "Tinte",
        slug: "tinte",
        variants: [{ id: 11, name: "Azul", image: "", available: true }],
      }),
    ],
  );
  assert.equal(result?.lines.length, 1);
  assert.equal(result?.lines[0].variant_id, 11);
  assert.deepEqual(result?.removed, ["Tinte · Rojo"]);
});

test("syncCartLines no quita un id que no se pidió", () => {
  const lines = [
    cartLine({ id: 1, name: "Tinte", slug: "tinte" }),
    cartLine({ id: 2, name: "Nuevo", slug: "nuevo", qty: 1 }),
  ];
  const result = syncCartLines(lines, [1], []);
  assert.equal(result?.lines.length, 1);
  assert.equal(result?.lines[0].id, 2);
  assert.deepEqual(result?.removed, ["Tinte"]);
});

test("syncCartLines no escribe si nada cambió", () => {
  const line = cartLine({
    id: 1,
    name: "Tinte",
    slug: "tinte",
    price: 1000,
    price_6: null,
    price_12: null,
    code: "",
    image: "",
    min_qty: 1,
    available: true,
  });
  assert.equal(
    syncCartLines([line], [1], [catalog({ id: 1, name: "Tinte", slug: "tinte" })]),
    null,
  );
});
