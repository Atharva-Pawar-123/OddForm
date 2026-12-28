export interface RecommendableItem {
  id: string;
  categorySlug: string;
  tags: string[];
  inStock: boolean;
}

/**
 * Simple, explainable rules-based recommendations (no ML, no third-party tracking).
 * Prioritizes in-stock items matching recently viewed categories or tags.
 */
export function recommendProducts(
  catalogue: RecommendableItem[],
  context: { viewedCategories?: string[]; viewedTags?: string[]; excludeIds?: string[] },
  limit = 4
): Array<{ item: RecommendableItem; reason: string }> {
  const excluded = new Set(context.excludeIds ?? []);
  const catSet = new Set(context.viewedCategories ?? []);
  const tagSet = new Set(context.viewedTags ?? []);

  const scored = catalogue
    .filter((item) => item.inStock && !excluded.has(item.id))
    .map((item) => {
      let score = 0;
      let reason = "Featured pick";
      if (catSet.has(item.categorySlug)) {
        score += 3;
        reason = "Matches a category you viewed";
      }
      const tagMatches = item.tags.filter((t) => tagSet.has(t)).length;
      if (tagMatches > 0) {
        score += tagMatches * 2;
        reason = "Similar style to items you viewed";
      }
      return { item, score, reason };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ item, reason }) => ({ item, reason }));
}
