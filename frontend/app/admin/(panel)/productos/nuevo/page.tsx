import { Suspense } from "react";
import Link from "next/link";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ProductForm } from "@/components/admin/ProductForm";
import { saveProduct } from "@/lib/admin";
import { getCategories } from "@/lib/api";
import { adminHref } from "@/lib/admin-session";

export default function NewProductPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  const categories = await getCategories();
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Nuevo producto</h1>
      <ProductForm action={saveProduct} categories={categories} />
      <p className="mt-6">
        <Link href={await adminHref("/admin/productos")} className="text-sm hover:underline">
          Volver a productos
        </Link>
      </p>
    </section>
  );
}
