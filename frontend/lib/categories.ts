import type { Category } from "@/lib/api";

export function flatCategories(categories: Category[], prefix = ""): { id: number; name: string }[] {
  return categories.flatMap((category) => [
    { id: category.id, name: `${prefix}${category.name}` },
    ...flatCategories(category.children, `${prefix}${category.name} / `),
  ]);
}
