import type { Category } from "@/lib/types";

type Node = Pick<Category, "id" | "name" | "parent_id">;

/** Main categories, each with its subcategories, keeping the order they came in. */
export function groupCategories<T extends Category>(categories: T[]): (T & { children: T[] })[] {
  return categories
    .filter((c) => c.parent_id === null)
    .map((main) => ({ ...main, children: categories.filter((c) => c.parent_id === main.id) }));
}

/** A category and every subcategory under it: a main category's page lists its subcategories' products too. */
export function withSubcategories(categories: Node[], id: number): number[] {
  return [id, ...categories.filter((c) => c.parent_id === id).map((c) => c.id)];
}

/**
 * Choices for a category drop-down: each main category followed by its subcategories,
 * which are labelled "Main › Sub" so they read clearly in a plain select.
 * Subcategories whose main category is not in the list come last.
 */
export function categoryOptions(categories: Node[]): { id: number; label: string }[] {
  const mains = categories.filter((c) => c.parent_id === null);
  const placed = new Set<number>();
  const options: { id: number; label: string }[] = [];
  for (const main of mains) {
    options.push({ id: main.id, label: main.name });
    placed.add(main.id);
    for (const sub of categories.filter((c) => c.parent_id === main.id)) {
      options.push({ id: sub.id, label: `${main.name} › ${sub.name}` });
      placed.add(sub.id);
    }
  }
  for (const rest of categories) if (!placed.has(rest.id)) options.push({ id: rest.id, label: rest.name });
  return options;
}
