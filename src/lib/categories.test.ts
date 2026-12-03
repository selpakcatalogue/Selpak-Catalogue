import { describe, expect, it } from "vitest";
import { categoryOptions, groupCategories, withSubcategories } from "./categories";
import type { Category } from "./types";

/** Only id, name and parent matter to these helpers; the other fields are filled in for the type. */
function category(id: number, name: string, parent_id: number | null = null): Category {
  return { id, name, parent_id } as Category;
}

const cleaning = category(1, "Cleaning");
const kitchen = category(2, "Kitchen");
const floor = category(3, "Floor cleaners", 1);
const glass = category(4, "Glass cleaners", 1);
const all = [cleaning, kitchen, floor, glass];

describe("groupCategories", () => {
  it("puts each subcategory under its main category, in the order given", () => {
    const groups = groupCategories(all);
    expect(groups.map((g) => g.name)).toEqual(["Cleaning", "Kitchen"]);
    expect(groups[0].children.map((c) => c.name)).toEqual(["Floor cleaners", "Glass cleaners"]);
    expect(groups[1].children).toEqual([]);
  });

  it("returns nothing for an empty list", () => {
    expect(groupCategories([])).toEqual([]);
  });
});

describe("withSubcategories", () => {
  it("returns the category and its subcategories", () => {
    expect(withSubcategories(all, 1)).toEqual([1, 3, 4]);
  });

  it("returns only the id when there are no subcategories", () => {
    expect(withSubcategories(all, 2)).toEqual([2]);
    expect(withSubcategories(all, 3)).toEqual([3]);
  });
});

describe("categoryOptions", () => {
  it("lists each main category followed by its subcategories as Main › Sub", () => {
    expect(categoryOptions(all)).toEqual([
      { id: 1, label: "Cleaning" },
      { id: 3, label: "Cleaning › Floor cleaners" },
      { id: 4, label: "Cleaning › Glass cleaners" },
      { id: 2, label: "Kitchen" },
    ]);
  });

  it("puts subcategories whose main category is missing at the end", () => {
    const orphan = category(9, "Orphan", 77);
    expect(categoryOptions([orphan, kitchen])).toEqual([
      { id: 2, label: "Kitchen" },
      { id: 9, label: "Orphan" },
    ]);
  });
});
