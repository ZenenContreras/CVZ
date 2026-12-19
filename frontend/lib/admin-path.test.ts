import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminHost,
  adminProxy,
  isAdminSurface,
  publicAdminPath,
  requestHost,
  storeHost,
  storeHref,
} from "./admin-path.ts";

test("en local la ruta del admin no cambia", () => {
  assert.equal(publicAdminPath("localhost:3000", "/admin/productos"), "/admin/productos");
  assert.equal(publicAdminPath("127.0.0.1:3000", "/admin"), "/admin");
  assert.deepEqual(adminProxy("localhost:3000", "/admin/productos"), { type: "next" });
});

test("en el subdominio se quita el prefijo y la raíz es el resumen", () => {
  assert.equal(publicAdminPath(adminHost, "/admin/productos"), "/productos");
  assert.equal(publicAdminPath(adminHost, "/admin"), "/");
  assert.equal(publicAdminPath(`${adminHost}:443`, "/admin/productos/4"), "/productos/4");
  assert.deepEqual(adminProxy(adminHost, "/productos"), { type: "rewrite", path: "/admin/productos" });
  assert.deepEqual(adminProxy(adminHost, "/"), { type: "rewrite", path: "/admin" });
  assert.deepEqual(adminProxy(adminHost, "/login"), { type: "rewrite", path: "/admin/login" });
  assert.deepEqual(adminProxy(adminHost, "/admin/productos"), {
    type: "redirect",
    path: `https://${adminHost}/productos`,
  });
});

test("la tienda manda /admin al subdominio", () => {
  assert.deepEqual(adminProxy("cacharreriazuluaga.com", "/admin/productos"), {
    type: "redirect",
    path: `https://${adminHost}/productos`,
  });
  assert.deepEqual(adminProxy("www.cacharreriazuluaga.com", "/admin"), {
    type: "redirect",
    path: `https://${adminHost}/`,
  });
});

test("www redirige al dominio sin www", () => {
  assert.deepEqual(adminProxy("www.cacharreriazuluaga.com", "/"), {
    type: "redirect",
    path: `https://${storeHost}/`,
  });
  assert.deepEqual(adminProxy("www.cacharreriazuluaga.com", "/c/belleza"), {
    type: "redirect",
    path: `https://${storeHost}/c/belleza`,
  });
  assert.deepEqual(adminProxy("www.cacharreriazuluaga.com", "/robots.txt"), {
    type: "redirect",
    path: `https://${storeHost}/robots.txt`,
  });
  assert.deepEqual(adminProxy(storeHost, "/c/belleza"), { type: "next" });
});

test("el panel es superficie de admin en el subdominio y en /admin", () => {
  assert.equal(isAdminSurface(adminHost, "/productos"), true);
  assert.equal(isAdminSurface("localhost:3000", "/admin/productos"), true);
  assert.equal(isAdminSurface("localhost:3000", "/"), false);
  assert.equal(isAdminSurface("cacharreriazuluaga.com", "/c/tornillos"), false);
});

test("en el admin las rutas de la tienda salen al dominio de la tienda", () => {
  assert.deepEqual(adminProxy(adminHost, "/pedido"), {
    type: "redirect",
    path: `https://${storeHost}/pedido`,
  });
  assert.deepEqual(adminProxy(adminHost, "/c/tornillos"), {
    type: "redirect",
    path: `https://${storeHost}/c/tornillos`,
  });
  assert.deepEqual(adminProxy(adminHost, "/robots.txt"), { type: "next" });
  assert.deepEqual(adminProxy(adminHost, "/sitemap.xml"), { type: "next" });
  assert.deepEqual(adminProxy(adminHost, "/productos"), {
    type: "rewrite",
    path: "/admin/productos",
  });
  assert.equal(storeHref(adminHost, "/"), `https://${storeHost}/`);
  assert.equal(storeHref("localhost:3000", "/"), "/");
});

test("detrás de Traefik gana x-forwarded-host", () => {
  assert.equal(
    requestHost({
      get(name) {
        if (name === "x-forwarded-host") return adminHost;
        if (name === "host") return "web:3000";
        return null;
      },
    }),
    adminHost,
  );
  assert.equal(
    requestHost({
      get(name) {
        if (name === "host") return "localhost:3000";
        return null;
      },
    }),
    "localhost:3000",
  );
});
