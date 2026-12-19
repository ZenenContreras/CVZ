import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { isAdminHost, requestHost, storeHref } from "@/lib/admin-path";
import { Fraunces, Geist } from "next/font/google";
import { VisitBeacon } from "@/components/VisitBeacon";
import { CartProvider, ShopFrame } from "@/components/cart/CartProvider";
import { CartSync } from "@/components/cart/CartSync";
import { ShopSearch } from "@/components/catalog/ShopSearch";
import { Header } from "@/components/layout/Header";
import { PersistentGoogleMap } from "@/components/PersistentGoogleMap";
import { ToastDock, ToastProvider } from "@/components/Toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const brandSerif = Fraunces({
  variable: "--font-brand-face",
  subsets: ["latin"],
  weight: ["700"],
});

const siteName = "Cacharrería y Variedades Zuluaga";
const siteDescription =
  "Catálogo mayorista de hogar, belleza y variedades en Valledupar. Arma el pedido y envíalo por WhatsApp.";

export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://cacharreriazuluaga.com"),
  title: {
    default: siteName,
    template: "%s · C.V.Z.",
  },
  description: siteDescription,
  applicationName: "C.V.Z.",
  authors: [{ name: "C.V.Z. S.A.S." }],
  creator: "C.V.Z. S.A.S.",
  keywords: [
    "cacharrería",
    "Valledupar",
    "mayorista",
    "hogar",
    "belleza",
    "variedades",
    "WhatsApp",
    "C.V.Z.",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    url: "/",
    siteName,
    title: siteName,
    description: siteDescription,
  },
  twitter: {
    card: "summary",
    title: siteName,
    description: siteDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} ${brandSerif.variable} h-full antialiased`}>
      <body className="min-h-full bg-paper font-sans text-ink">
        <Suspense
          fallback={
            <CartProvider>
              <ToastProvider>
                <Header />
                <main>{children}</main>
              </ToastProvider>
            </CartProvider>
          }
        >
          <Document>{children}</Document>
        </Suspense>
      </body>
    </html>
  );
}

async function Document({ children }: { children: ReactNode }) {
  const host = requestHost(await headers());
  return (
    <CartProvider onAdminHost={isAdminHost(host)}>
      <ToastProvider>
        <Suspense fallback={null}>
          <CartSync />
          <VisitBeacon />
        </Suspense>
        <Header storeHomeHref={storeHref(host, "/")} />
        <ShopSearch />
        <Suspense fallback={<main>{children}</main>}>
          <ShopFrame>
            <main>{children as ReactNode}</main>
          </ShopFrame>
        </Suspense>
        <Suspense fallback={null}>
          <ToastDock />
        </Suspense>
        <Suspense fallback={null}>
          <PersistentGoogleMap />
        </Suspense>
      </ToastProvider>
    </CartProvider>
  );
}
