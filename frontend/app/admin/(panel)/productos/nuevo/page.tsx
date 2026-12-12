import { Suspense } from "react";
import Link from "next/link";
import { ProductForm } from "@/components/admin/ProductForm";
import { saveProduct } from "@/lib/admin";
import { getCategories } from "@/lib/api";
import { flatCategories } from "@/lib/categories";

export default function NewProductPage() {
  return (
    <Suspense fallback={<p>Cargando formulario…</p>}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  const categories = flatCategories(await getCategories());
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Nuevo producto</h1>
      <ProductForm action={saveProduct} categories={categories} />
      <p className="mt-6">
        <Link href="/admin/productos" className="text-sm hover:underline">
          Volver a productos
        </Link>
      </p>
    </section>
  );
}
