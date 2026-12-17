import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ProductForm } from "@/components/admin/ProductForm";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { VariantManager } from "@/components/admin/VariantManager";
import { saveProduct } from "@/lib/admin";
import { getAdminProduct } from "@/lib/admin-api";
import { getCategories } from "@/lib/api";
import { adminHref } from "@/lib/admin-session";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories] = await Promise.all([getAdminProduct(id), getCategories()]);
  if (!product) notFound();
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Editar producto</h1>
      <UnsavedGuard>
        <ProductForm action={saveProduct} product={product} categories={categories} guard={false} />
        <VariantManager productID={product.id} variants={product.variants ?? []} />
      </UnsavedGuard>
      <p className="mt-6">
        <Link href={await adminHref("/admin/productos")} className="text-sm hover:underline">
          Volver a productos
        </Link>
      </p>
    </section>
  );
}
