import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { groupCategories } from "@/lib/categories";
import { getCategories } from "@/lib/catalog";
import { imageUrl } from "@/lib/format";

export const metadata: Metadata = {
  title: "All categories",
  description: "Browse every category and subcategory in the store.",
  alternates: { canonical: "/categories" },
};

/** Every main category with its subcategories. Opened from the phone bottom bar. */
export default async function CategoriesPage() {
  const groups = groupCategories(await getCategories());

  return (
    <div className="shell py-8">
      <h1 className="text-3xl font-bold">All categories</h1>
      {groups.length === 0 ? (
        <p className="mt-4 text-muted-foreground">Categories are coming soon.</p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <li key={group.id} className="panel overflow-hidden">
              <Link href={`/category/${group.slug}`} className="flex items-center gap-4 p-4 text-ink hover:no-underline hover:bg-secondary/60">
                <span className="relative block size-16 shrink-0 rounded-lg bg-[var(--blue-50)]">
                  {group.image_path ? (
                    <Image src={imageUrl(group.image_path)} alt="" fill sizes="64px" className="object-contain p-1.5 mix-blend-multiply" />
                  ) : (
                    <Package className="absolute inset-0 m-auto size-8 text-[var(--blue-500)]" strokeWidth={1.5} aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold">{group.name}</span>
                  {group.description && <span className="block truncate text-sm text-muted-foreground">{group.description}</span>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
              {group.children.length > 0 && (
                <ul className="flex flex-wrap gap-2 border-t px-4 py-3" aria-label={`${group.name} subcategories`}>
                  {group.children.map((child) => (
                    <li key={child.id}>
                      <Link
                        href={`/category/${child.slug}`}
                        className="inline-flex h-9 items-center rounded-full border bg-card px-3.5 text-sm font-medium text-ink hover:border-primary hover:no-underline"
                      >
                        {child.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <Link href="/shop" className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:no-underline">
        See all products
      </Link>
    </div>
  );
}
