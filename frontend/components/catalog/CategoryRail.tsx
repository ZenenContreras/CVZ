"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { Category } from "@/lib/api";
import { rememberCatalog } from "@/components/catalog/BackButton";

export function CategoryRail({ categories }: { categories: Category[] }) {
  const path = usePathname() || "/";
  useEffect(() => {
    rememberCatalog(path);
  }, [path]);
  const slug = path.startsWith("/c/") ? decodeURIComponent(path.slice(3).split("/")[0] ?? "") : "";
  const branch = branchOf(categories, slug);

  return (
    <div className="border-b border-line bg-paper">
      <Rail
        label="Categorías"
        items={[
          { href: "/", name: "Todo", current: path === "/" },
          ...categories.map((category) => ({
            href: `/c/${category.slug}`,
            name: category.name,
            current: branch.rootSlug === category.slug,
          })),
        ]}
      />
      {slug && branch.rootSlug && branch.children.length > 0 && (
        <Rail
          label="Subcategorías"
          items={[
            { href: `/c/${branch.rootSlug}`, name: "Todo", current: slug === branch.rootSlug },
            ...branch.children.map((category) => ({
              href: `/c/${category.slug}`,
              name: category.name,
              current: category.slug === (branch.mark || slug),
            })),
          ]}
        />
      )}
    </div>
  );
}

function Rail({
  label,
  items,
}: {
  label: string;
  items: { href: string; name: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="scroll-rail mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              className={`inline-block border-b-2 py-3 text-sm hover:underline ${
                item.current ? "border-ink font-medium" : "border-transparent"
              }`}
            >
              {item.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function branchOf(categories: Category[], slug: string) {
  const empty = { rootSlug: undefined as string | undefined, children: [] as Category[], mark: "" };
  if (!slug) return empty;
  for (const root of categories) {
    if (root.slug === slug) return { rootSlug: root.slug, children: root.children, mark: "" };
    const mark = directChild(root.children, slug);
    if (mark) return { rootSlug: root.slug, children: root.children, mark };
  }
  return empty;
}

function directChild(nodes: Category[], slug: string): string {
  for (const node of nodes) {
    if (node.slug === slug || contains(node.children, slug)) return node.slug;
  }
  return "";
}

function contains(nodes: Category[], slug: string): boolean {
  return nodes.some((node) => node.slug === slug || contains(node.children, slug));
}
