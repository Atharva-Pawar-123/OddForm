import { describe, expect, it } from "vitest";
import { parseShopSearchParams } from "@/lib/modules/catalogue/queries";
import { recommendProducts } from "@/lib/modules/recommendations/rules";

describe("Storefront discovery helpers", () => {
  it("parses valid URL filter/sort params and falls back safely on invalid values", () => {
    expect(
      parseShopSearchParams({ q: "hoodie", size: "L", sort: "price_asc", page: "2" })
    ).toEqual({
      q: "hoodie",
      category: undefined,
      gender: undefined,
      size: "L",
      inStock: undefined,
      sort: "price_asc",
      page: 2,
    });

    // Invalid sort/size/page safely fall back
    expect(
      parseShopSearchParams({ sort: "DROP TABLE", size: "99XL", page: "-5" })
    ).toEqual({ sort: "newest", page: 1 });
  });

  it("recommends in-stock items matching viewed categories/tags with clear reasons", () => {
    const catalogue = [
      { id: "1", categorySlug: "hoodies", tags: ["minimal"], inStock: true },
      { id: "2", categorySlug: "oversized-tees", tags: ["anime", "dark"], inStock: true },
      { id: "3", categorySlug: "hoodies", tags: ["anime"], inStock: false },
      { id: "4", categorySlug: "caps", tags: ["minimal"], inStock: true },
    ];
    const recs = recommendProducts(
      catalogue,
      { viewedCategories: ["oversized-tees"], viewedTags: ["anime"], excludeIds: ["1"] },
      2
    );
    expect(recs[0]?.item.id).toBe("2");
    expect(recs[0]?.reason).toMatch(/Similar style|category/);
    expect(recs.some((r) => r.item.id === "1")).toBe(false);
    expect(recs.some((r) => r.item.id === "3")).toBe(false);
  });
});
