import { cacheTag } from "next/cache";
import { getCategories } from "@/lib/api";
import { CategoryRail } from "@/components/catalog/CategoryRail";

export async function ShopNav() {
  "use cache";
  cacheTag("categories");
  const categories = await getCategories();
  return <CategoryRail categories={categories} />;
}
