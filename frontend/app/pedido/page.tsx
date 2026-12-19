import type { Metadata } from "next";
import { Pedido } from "@/components/cart/Pedido";

export const metadata: Metadata = {
  title: "Pedido",
  description: "Revisa tu pedido y envíalo por WhatsApp a Cacharrería y Variedades Zuluaga.",
  robots: { index: false, follow: true },
};

export default function PedidoPage() {
  return <Pedido />;
}
