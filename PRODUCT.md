# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Quien compra en la cacharrería, en Valledupar y alrededores: tenderos que reponen y hogares que buscan un producto concreto. Llegan sin cuenta. El trabajo es encontrar el producto entre muchas categorías y mandar el pedido por WhatsApp, para recoger en la tienda o para domicilio.

## Product Purpose

Tienda en línea de Cacharrería y Variedades Zuluaga. Muestra el catálogo real, deja armar un carrito en el navegador y cierra el pedido en WhatsApp. Hay éxito cuando el mensaje que llega a la tienda trae los productos, las cantidades y si es recoger o domicilio, sin registro y sin pasarela.

## Positioning

Es el mostrador de la galería, no un marketplace. El catálogo es el de la tienda física. No hay usuarios ni pago en línea: el pedido sale por el mismo WhatsApp con el que la tienda ya vende.

## Operating Context

La tienda está en la Carrera 7 #18B-23, Galería, Valledupar, Cesar. Atiende de lunes a sábado, 8:00 a. m. a 4:40 p. m. Los pedidos van al WhatsApp +57 310 780 0741 (el enlace público del Instagram, wa.link/dyjkxl). Se presenta como mayorista de hogar, belleza y variedades, con precios competitivos.

El catálogo vive en Postgres y lo pinta Next. Las categorías son un árbol (`parent_id`). Listar una categoría incluye los productos de sus subcategorías. Hoy la semilla trae unas pocas categorías de prueba; el surtido previsto es mucho más amplio (Belleza, Dulcería, Barbería, Papelería, Peluches, Plásticos, Ferretería, Piñatería y otras). Se esperan como mínimo unos 500 productos. Los precios son enteros en pesos colombianos. Un producto está disponible o agotado. Puede tener cantidad mínima, precios por tramo (6 y 12) y variaciones (p. ej. colores) con foto propia.

Hay un administrador en `/admin` para categorías, productos y variaciones. El navegador de la tienda no llama al API: Next hace el fetch en el servidor.

Inferido: buena parte del tráfico llega desde Instagram, en el teléfono.

## Capabilities and Constraints

- Carrito en `localStorage`. No hay registro, login ni pasarela de la tienda.
- Un producto sin variación se agrega con su cantidad mínima desde la tarjeta y desde la ficha. Con variaciones se puede mezclar desde 1. El pedido agrupa por código: el mínimo y el descuento por tramo suman entre variaciones. WhatsApp no abre si falta el mínimo; el aviso en rojo solo sale cuando falta.
- Elegir una variación en la ficha cambia la foto al instante, sin otra página. La URL con variación es para el enlace directo.
- El checkout pide recoger en tienda o domicilio. Domicilio exige la dirección. Recoger muestra la dirección del almacén. «Completar compra» abre WhatsApp con el pedido escrito.
- El costo y la zona de domicilio no están definidos: la tienda los confirma en el chat. No se inventan.
- La paginación es de 24, con `OFFSET`, tope 100.
- `cacheComponents` está activo: el fetch va dentro de `<Suspense>`; las pantallas usan skeletons, no textos de «Cargando…».
- El API no tiene CORS. Categorías, productos y variaciones salen del API; el admin los edita sin tocar el código de la tienda.
- Textos de la tienda en español. `lang="es"`.

## Brand Commitments

Nombre: Cacharrería y Variedades Zuluaga. Marca corta: C.V.Z. S.A.S. El Instagram https://www.instagram.com/cvz_s.a.s/ es la referencia de identidad. El sello es un disco blanco con aro negro, «C.V.Z.» en serif, «S.A.S.» pequeño y una figura arriba. La voz es de mostrador: mayorista, precios a la vista, pedidos por WhatsApp. Directa, comercial. No es una marca de lujo ni el modo oscuro de Instagram.

## Evidence on Hand

Biografía observada en @cvz_s.a.s: mayorista de hogar, belleza y variedades; precios competitivos; Galería Valledupar, Cesar; lun–sáb 8:00 a. m.–4:40 p. m.; pedidos por WhatsApp. El número sale del propio wa.link. La calle la confirmó quien pidió la tienda. Historias destacadas: Belleza, Dulcería, Barbería, Papelería, Peluches, Plástico, Ferretería, Piñatería. No hay archivo de logo en el repo (el avatar de Instagram es una foto de 150 px). No hay testimonios, tarifas de domicilio ni fotos de producto en la base. No se inventan.

## Product Principles

- El catálogo manda: categoría, nombre, precio y disponibilidad antes que el adorno.
- Un pedido es un mensaje de WhatsApp que la tienda puede despachar.
- Nadie crea una cuenta para comprar.
- Con cientos de productos, la tienda pagina, pinta en el servidor y no carga peso de más.
- Lo que el administrador edita (categorías, productos, precios, disponibilidad, variaciones) se lee del API.
