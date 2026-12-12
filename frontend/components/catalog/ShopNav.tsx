import { getCategories } from "@/lib/api";
import { CategoryRail } from "@/components/catalog/CategoryRail";

export async function ShopNav() {
  const categories = await getCategories();
  return <CategoryRail categories={categories} />;
}
