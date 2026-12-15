"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Brand, Category } from "@/lib/api";
import { rememberCatalog } from "@/components/catalog/BackButton";

export function CategoryRail({ categories }: { categories: Category[] }) {
  const path = usePathname() || "/";
  const params = useSearchParams();
  const marca = params.get("marca") ?? "";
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
      {slug && branch.brands.length > 0 && (
        <Rail
          label="Marcas"
          items={[
            { href: withMarca(path, params, ""), name: "Todas", current: marca === "" },
            ...branch.brands.map((brand) => ({
              href: withMarca(path, params, brand.slug),
              name: brand.name,
              current: marca === brand.slug,
            })),
          ]}
        />
      )}
      {slug && branch.children.length > 0 && (
        <Rail
          label="Subcategorías"
          items={branch.children.map((category) => ({
            href: marca ? `/c/${category.slug}?marca=${encodeURIComponent(marca)}` : `/c/${category.slug}`,
            name: category.name,
            current: category.slug === (branch.mark || slug),
          }))}
        />
      )}
    </div>
  );
}

function withMarca(path: string, current: URLSearchParams, marca: string) {
  const next = new URLSearchParams(current);
  next.delete("page");
  if (marca) next.set("marca", marca);
  else next.delete("marca");
  const query = next.toString();
  return query ? `${path}?${query}` : path;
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
  const empty = { rootSlug: undefined as string | undefined, children: [] as Category[], brands: [] as Brand[], mark: "" };
  if (!slug) return empty;
  for (const root of categories) {
    if (root.slug === slug) return { rootSlug: root.slug, children: root.children, brands: root.brands ?? [], mark: "" };
    const mark = directChild(root.children, slug);
    if (mark) return { rootSlug: root.slug, children: root.children, brands: root.brands ?? [], mark };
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
