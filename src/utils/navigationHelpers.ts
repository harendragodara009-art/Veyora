import type { CategoryNavItem, NavigationItem } from '../config/storefront.schema';

const MAX_SEARCH_QUERY_LENGTH = 120;

/**
 * Safely sanitizes a storefront search query and builds a URL-encoded /search route.
 */
export function buildSearchRoute(rawQuery: string): string {
  const normalized = rawQuery.replace(/\s+/g, ' ').trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
  if (!normalized) {
    return '/search';
  }
  const params = new URLSearchParams();
  params.set('q', normalized);
  return `/search?${params.toString()}`;
}

/**
 * Safely extracts and normalizes the `q` parameter from a location.search string.
 */
export function parseSearchQueryParam(search: string): string {
  const params = new URLSearchParams(search);
  const raw = params.get('q') ?? '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
}

export interface ResolvedCategoryMatch {
  category: CategoryNavItem;
  subcategory?: NavigationItem;
}

/**
 * Resolves either a top-level category slug (e.g. "fashion") or any nested
 * mega-menu subcategory route slug (e.g. "fashion-men", "home-decor").
 */
export function findCategoryBySlug(
  categories: CategoryNavItem[],
  slug: string | undefined,
): ResolvedCategoryMatch | undefined {
  if (!slug) return undefined;
  const targetPath = `/category/${slug}`;

  for (const category of categories) {
    if (category.slug === slug || category.to === targetPath) {
      return { category };
    }
    for (const column of category.columns) {
      const sub = column.links.find((link) => link.to === targetPath);
      if (sub) {
        return { category, subcategory: sub };
      }
    }
  }

  return undefined;
}

export interface TaxonomyNavMatch {
  id: string;
  label: string;
  parentLabel?: string;
  to: string;
  note: string;
}

/**
 * Deterministically filters configured navigation categories and subcategories
 * matching a query string so URL-driven /search navigation immediately shows
 * honest taxonomy links without fabricating products.
 */
export function filterTaxonomyMatches(
  categories: CategoryNavItem[],
  rawQuery: string,
): TaxonomyNavMatch[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const results: TaxonomyNavMatch[] = [];
  const seen = new Set<string>();

  for (const cat of categories) {
    if (!cat.visible) continue;
    const catHaystack = `${cat.label} ${cat.slug} ${cat.editorialNote}`.toLowerCase();
    if (tokens.some((t) => catHaystack.includes(t)) && !seen.has(cat.to)) {
      seen.add(cat.to);
      results.push({
        id: cat.id,
        label: cat.label,
        to: cat.to,
        note: cat.editorialNote,
      });
    }

    for (const col of cat.columns) {
      for (const link of col.links) {
        if (!link.visible || seen.has(link.to)) continue;
        const linkHaystack = `${link.label} ${col.heading} ${cat.label}`.toLowerCase();
        if (tokens.some((t) => linkHaystack.includes(t))) {
          seen.add(link.to);
          results.push({
            id: link.id,
            label: link.label,
            parentLabel: `${cat.label} · ${col.heading}`,
            to: link.to,
            note: 'Planned navigation category — product inventory connects in the catalogue phase.',
          });
        }
      }
    }
  }

  return results;
}
