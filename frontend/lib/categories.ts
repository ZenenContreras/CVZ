import type { Category } from "@/lib/api";

export type FlatCategory = {
  id: number;
  name: string;
  label: string;
  parent_id?: number;
};

export function flatCategories(categories: Category[], prefix = ""): FlatCategory[] {
  return categories.flatMap((category) => [
    {
      id: category.id,
      name: category.name,
      label: `${prefix}${category.name}`,
      parent_id: category.parent_id,
    },
    ...flatCategories(category.children, `${prefix}${category.name} / `),
  ]);
}
