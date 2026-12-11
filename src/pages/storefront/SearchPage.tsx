import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import {
  fetchPublicProducts,
  type PublicProductsResponse,
} from '../../services/catalogueApi';
import {
  PRODUCT_SORT_OPTIONS,
  type ProductSortOption,
} from '../../schemas/catalogue.schema';
import { filterTaxonomyMatches } from '../../utils/navigationHelpers';
import { ProductCatalogView } from '../../components/catalogue/ProductCatalogView';

const DEFAULT_PAGINATION = {
  page: 1,
  pageSize: 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function SearchPage() {
  const { config } = useStorefrontConfig();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = (searchParams.get('q') ?? '').trim();
  const rawSort = searchParams.get('sort') ?? 'newest';
  const sort: ProductSortOption = PRODUCT_SORT_OPTIONS.includes(rawSort as ProductSortOption)
    ? (rawSort as ProductSortOption)
    : 'newest';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const attrKey = searchParams.get('attrKey') ?? '';
  const attrValue = searchParams.get('attrValue') ?? '';

  const [draftQuery, setDraftQuery] = useState(urlQuery);
  const [data, setData] = useState<PublicProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraftQuery(urlQuery);
  }, [urlQuery]);

  usePageSeo({
    title: urlQuery
      ? `Search “${urlQuery}” · ${config.brand.name}`
      : `Search Catalogue · ${config.brand.name}`,
    description: `Search published products, brands, and active categories across ${config.brand.name}.`,
    canonicalPath: '/search',
  });

  const runCatalogueSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPublicProducts({
        q: urlQuery || undefined,
        attrKey: attrKey || undefined,
        attrValue: attrValue || undefined,
        sort,
        page,
        pageSize: 12,
      });
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to search the published catalogue right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [urlQuery, attrKey, attrValue, sort, page]);

  useEffect(() => {
    void runCatalogueSearch();
  }, [runCatalogueSearch]);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: draftQuery.trim() || null, attrKey: null, attrValue: null, page: '1' });
  };

  const handleClearQuery = () => {
    setDraftQuery('');
    updateParams({ q: null, attrKey: null, attrValue: null, page: '1' });
  };

  // Match active Firestore categories (plus configured navigation departments if none live yet)
  const matchingActiveCategories = useMemo(() => {
    const liveCats = data?.categories ?? [];
    if (!urlQuery) return liveCats.filter((c) => c.parentCategoryId === null);
    const lower = urlQuery.toLowerCase();
    return liveCats.filter(
      (c) =>
        c.name.toLowerCase().includes(lower) ||
        c.slug.toLowerCase().includes(lower) ||
        c.description.toLowerCase().includes(lower),
    );
  }, [data?.categories, urlQuery]);

  const configuredTaxonomyMatches = useMemo(
    () => (urlQuery ? filterTaxonomyMatches(config.navigation.categoryNav, urlQuery) : []),
    [config.navigation.categoryNav, urlQuery],
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border border-[#E2DDD3] bg-white p-6 sm:p-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B6066]">
          <span>Catalogue Discovery</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[#172B3A]">/search</span>
        </div>

        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight text-[#172B3A] sm:text-5xl text-balance">
          Search Published Catalogue
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5B6066] sm:text-base">
          Search case-insensitively across published product names, categories, subcategories,
          brands, and SKUs. Query terms persist in the page URL for sharing and navigation.
        </p>

        <form onSubmit={handleSearchSubmit} className="mt-7 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="veyora-catalogue-search-input" className="sr-only">
              Search products, categories, or brands
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#777777]"
              aria-hidden="true"
            />
            <Input
              id="veyora-catalogue-search-input"
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search by product name, category, brand, or SKU..."
              className="pl-10 pr-10"
            />
            {draftQuery && (
              <button
                type="button"
                onClick={handleClearQuery}
                aria-label="Clear search query"
                className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[#5B6066] hover:text-[#172B3A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>

        {urlQuery && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6066]">
            <p>
              Showing published matches for{' '}
              <span className="font-mono-tabular font-medium text-[#172B3A]">
                &ldquo;{urlQuery}&rdquo;
              </span>
            </p>
            <button
              type="button"
              onClick={handleClearQuery}
              className="font-medium text-[#172B3A] underline-offset-4 hover:underline cursor-pointer"
            >
              Reset search
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-3 border border-[#8C2D2D] bg-[#F9EFEF] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs text-[#8C2D2D]">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void runCatalogueSearch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        )}

        {/* Matching Active Categories */}
        {!loading && !error && matchingActiveCategories.length > 0 && (
          <div className="mt-8 border-t border-[#E2DDD3] pt-6">
            <h2 className="text-xs font-semibold tracking-wider text-[#9E7C4C]">
              {urlQuery ? 'Matching Active Categories' : 'Active Categories'}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {matchingActiveCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#E2DDD3] bg-[#F6F4EF] px-4 text-xs font-medium text-[#172B3A] transition-colors hover:border-[#172B3A] hover:bg-white"
                >
                  <span>{cat.name}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Fallback Department Matches when no active Firestore categories match yet */}
        {!loading &&
          !error &&
          urlQuery &&
          matchingActiveCategories.length === 0 &&
          configuredTaxonomyMatches.length > 0 && (
            <div className="mt-8 border-t border-[#E2DDD3] pt-6">
              <h2 className="text-xs font-semibold tracking-wider text-[#9E7C4C]">
                Department Navigation Matches
              </h2>
              <div className="mt-3 divide-y divide-[#E2DDD3] border border-[#E2DDD3]">
                {configuredTaxonomyMatches.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 bg-[#F6F4EF] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      {item.parentLabel && (
                        <p className="text-[11px] font-medium text-[#8A6A3B]">{item.parentLabel}</p>
                      )}
                      <p className="text-sm font-semibold text-[#172B3A]">{item.label}</p>
                    </div>
                    <Link
                      to={item.to}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B3A] hover:underline whitespace-nowrap shrink-0"
                    >
                      Open Department
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>

      {/* Real Published Product Results */}
      <div className="mt-10">
        <ProductCatalogView
          products={data?.products ?? []}
          categories={data?.categories ?? []}
          pagination={data?.pagination ?? DEFAULT_PAGINATION}
          availableFacets={data?.availableFacets ?? []}
          loading={loading}
          error={error}
          onRetry={() => void runCatalogueSearch()}
          sort={sort}
          onSortChange={(nextSort) => updateParams({ sort: nextSort, page: '1' })}
          selectedAttrKey={attrKey}
          selectedAttrValue={attrValue}
          onAttributeFilterChange={(key, value) =>
            updateParams({ attrKey: key || null, attrValue: value || null, page: '1' })
          }
          onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          showCategoryFilter={false}
          emptyTitle={
            urlQuery
              ? `No Published Products Match “${urlQuery}”`
              : 'No Published Products in Catalogue Yet'
          }
          emptyDescription={
            urlQuery
              ? 'Try another product name, category, or brand term, or browse active departments in the Shop directory.'
              : 'Published products created by verified VEYORA administrators will become immediately searchable here.'
          }
        />
      </div>
    </section>
  );
}
