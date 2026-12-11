import Link from "next/link";
import type { Category } from "@/lib/api";

export function CategoryTree({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;
  return (
    <ul className="space-y-1">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={`/c/${category.slug}`}
            className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
          >
            {category.name}
          </Link>
          {category.children.length > 0 && (
            <div className="mt-1 ml-4">
              <CategoryTree categories={category.children} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
