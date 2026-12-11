import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
import { ProductCatalogView } from '../../components/catalogue/ProductCatalogView';

const DEFAULT_PAGINATION = {
  page: 1,
  pageSize: 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function ShopPage() {
  const { config } = useStorefrontConfig();
  const [searchParams, setSearchParams] = useSearchParams();

  const categorySlug = searchParams.get('category') ?? '';
  const attrKey = searchParams.get('attrKey') ?? '';
  const attrValue = searchParams.get('attrValue') ?? '';
  const rawSort = searchParams.get('sort') ?? 'newest';
  const sort: ProductSortOption = PRODUCT_SORT_OPTIONS.includes(rawSort as ProductSortOption)
    ? (rawSort as ProductSortOption)
    : 'newest';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [data, setData] = useState<PublicProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageSeo({
    title: `Shop Catalogue · ${config.brand.name}`,
    description: `Browse published pieces across Fashion, Home & Kitchen, Beauty, Lifestyle, and Electronics at ${config.brand.name}.`,
    canonicalPath: '/shop',
  });

  const loadCatalogue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPublicProducts({
        category: categorySlug || undefined,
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
          : 'Unable to load published products from Firestore right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [categorySlug, attrKey, attrValue, sort, page]);

  useEffect(() => {
    void loadCatalogue();
  }, [loadCatalogue]);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <nav aria-label="Breadcrumb" className="text-xs text-[#5B6066]">
        <ol className="flex items-center gap-2">
          <li>
            <Link to="/" className="hover:text-[#172B3A] hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-[#172B3A]">
            Shop
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="font-mono-tabular text-xs text-[#9E7C4C]">VEYORA Storefront Catalogue</p>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-[#172B3A] sm:text-5xl text-balance">
          Curated Catalogue
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5B6066] sm:text-base">
          Explore published pieces across our active departments. Only verified, published items
          from the live Firestore catalogue are displayed here.
        </p>
      </header>

      {/* Department Directory Links (when Firestore has no active categories yet, guide visitors to configured pillars) */}
      {!loading && !error && (data?.categories.length ?? 0) === 0 && (
        <div className="mt-8 border-t border-[#E2DDD3] pt-6">
          <p className="text-xs font-medium text-[#5B6066]">Planned Department Architecture</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {config.navigation.categoryNav.map((dept) => (
              <Link
                key={dept.id}
                to={dept.to}
                className="inline-flex min-h-[40px] items-center border border-[#E2DDD3] bg-white px-4 text-xs font-medium text-[#172B3A] transition-colors hover:border-[#172B3A]"
              >
                {dept.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10">
        <ProductCatalogView
          products={data?.products ?? []}
          categories={data?.categories ?? []}
          pagination={data?.pagination ?? DEFAULT_PAGINATION}
          availableFacets={data?.availableFacets ?? []}
          loading={loading}
          error={error}
          onRetry={() => void loadCatalogue()}
          sort={sort}
          onSortChange={(nextSort) => updateParams({ sort: nextSort, page: '1' })}
          selectedCategorySlug={categorySlug}
          onCategoryFilterChange={(nextSlug) =>
            updateParams({ category: nextSlug || null, attrKey: null, attrValue: null, page: '1' })
          }
          selectedAttrKey={attrKey}
          selectedAttrValue={attrValue}
          onAttributeFilterChange={(key, value) =>
            updateParams({ attrKey: key || null, attrValue: value || null, page: '1' })
          }
          onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          emptyTitle={
            categorySlug || attrKey
              ? 'No Matching Published Products'
              : 'No Published Products Yet'
          }
          emptyDescription={
            categorySlug || attrKey
              ? 'No published items currently match the active filters. Clear filters to browse all published pieces.'
              : 'The live VEYORA product catalogue is ready and connected to Firestore. Published products added by verified administrators will appear here automatically.'
          }
        />
      </div>
    </section>
  );
}
