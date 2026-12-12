import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Geist } from "next/font/google";
import { CartProvider, ShopFrame } from "@/components/cart/CartProvider";
import { CatalogSearch } from "@/components/catalog/CatalogSearch";
import { Header } from "@/components/layout/Header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cacharrería y Variedades Zuluaga",
  description: "Catálogo y pedidos por WhatsApp de Cacharrería y Variedades Zuluaga.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-paper font-sans text-ink">
        <CartProvider>
          <Header />
          <Suspense fallback={<div className="h-16 border-b border-line bg-paper" />}>
            <CatalogSearch />
          </Suspense>
          <Suspense fallback={<main>{children}</main>}>
            <ShopFrame>
              <main>{children as ReactNode}</main>
            </ShopFrame>
          </Suspense>
        </CartProvider>
      </body>
    </html>
  );
}
