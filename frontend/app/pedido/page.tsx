import type { Metadata } from "next";
import { Pedido } from "@/components/cart/Pedido";

export const metadata: Metadata = {
  title: "Pedido · Cacharrería y Variedades Zuluaga",
};

export default function PedidoPage() {
  return <Pedido />;
}
