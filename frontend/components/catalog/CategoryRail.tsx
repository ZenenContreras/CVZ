import Link from "next/link";
import type { Category } from "@/lib/api";

export function CategoryRail({
  categories,
  activeSlug,
}: {
  categories: Category[];
  activeSlug?: string;
}) {
  const branch = branchOf(categories, activeSlug);
  return (
    <div className="sticky top-14 z-20 bg-paper">
      <Rail
        label="Categorías"
        items={[
          { href: "/", name: "Todo", current: !activeSlug },
          ...categories.map((category) => ({
            href: `/c/${category.slug}`,
            name: category.name,
            current: branch.rootSlug === category.slug,
          })),
        ]}
      />
      {activeSlug && branch.children.length > 0 && (
        <Rail
          label="Subcategorías"
          items={branch.children.map((category) => ({
            href: `/c/${category.slug}`,
            name: category.name,
            current: category.slug === (branch.mark ?? activeSlug),
          }))}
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
    <nav aria-label={label} className="border-b border-line">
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

function branchOf(categories: Category[], slug?: string) {
  if (!slug) return { rootSlug: undefined, children: [] as Category[], mark: undefined };
  for (const root of categories) {
    if (root.slug === slug) {
      return { rootSlug: root.slug, children: root.children, mark: undefined as string | undefined };
    }
    const mark = directChild(root.children, slug);
    if (mark) return { rootSlug: root.slug, children: root.children, mark };
  }
  return { rootSlug: undefined, children: [] as Category[], mark: undefined };
}

function directChild(nodes: Category[], slug: string): string | undefined {
  for (const node of nodes) {
    if (node.slug === slug || contains(node.children, slug)) return node.slug;
  }
}

function contains(nodes: Category[], slug: string): boolean {
  return nodes.some((node) => node.slug === slug || contains(node.children, slug));
}
