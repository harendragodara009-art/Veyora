import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import {
  fetchPublicCategoryBySlug,
  fetchPublicProducts,
  type PublicCategoryDetailResponse,
  type PublicProductsResponse,
} from '../../services/catalogueApi';
import {
  PRODUCT_SORT_OPTIONS,
  type ProductSortOption,
} from '../../schemas/catalogue.schema';
import { findCategoryBySlug } from '../../utils/navigationHelpers';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { ProductCatalogView } from '../../components/catalogue/ProductCatalogView';
import { buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';

const DEFAULT_PAGINATION = {
  page: 1,
  pageSize: 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function CategoryPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { config } = useStorefrontConfig();
  const [searchParams, setSearchParams] = useSearchParams();

  const attrKey = searchParams.get('attrKey') ?? '';
  const attrValue = searchParams.get('attrValue') ?? '';
  const rawSort = searchParams.get('sort') ?? 'newest';
  const sort: ProductSortOption = PRODUCT_SORT_OPTIONS.includes(rawSort as ProductSortOption)
    ? (rawSort as ProductSortOption)
    : 'newest';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [categoryDetail, setCategoryDetail] = useState<PublicCategoryDetailResponse | null>(null);
  const [productsData, setProductsData] = useState<PublicProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const navFallback = findCategoryBySlug(config.navigation.categoryNav, slug);
  const pillarFallback = config.homepage.pillars.find((p) => p.slug === slug);

  const loadCategoryData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, products] = await Promise.all([
        fetchPublicCategoryBySlug(slug),
        fetchPublicProducts({
          category: slug,
          attrKey: attrKey || undefined,
          attrValue: attrValue || undefined,
          sort,
          page,
          pageSize: 12,
        }),
      ]);
      setCategoryDetail(detail);
      setProductsData(products);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load category details from Firestore right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [slug, attrKey, attrValue, sort, page]);

  useEffect(() => {
    void loadCategoryData();
  }, [loadCategoryData]);

  const resolvedTitle = categoryDetail
    ? categoryDetail.category.name
    : navFallback?.subcategory
      ? navFallback.subcategory.label
      : navFallback
        ? navFallback.category.label
        : pillarFallback
          ? pillarFallback.name
          : '';

  const resolvedDescription = categoryDetail
    ? categoryDetail.category.description ||
      `Explore published pieces in ${categoryDetail.category.name} at ${config.brand.name}.`
    : navFallback?.subcategory
      ? `Department subcategory under ${navFallback.category.label}. ${navFallback.category.editorialNote}`
      : navFallback
        ? navFallback.category.editorialNote
        : pillarFallback
          ? pillarFallback.summary
          : '';

  const heroImageUrl =
    categoryDetail?.category.imageUrl ||
    (!categoryDetail && navFallback?.category.featuredVisual?.imagePath
      ? navFallback.category.featuredVisual.imagePath
      : '');
  const isLocalFallbackHero =
    !categoryDetail?.category.imageUrl && Boolean(navFallback?.category.featuredVisual?.imagePath);

  const seoTitle =
    categoryDetail?.category.seoTitle ||
    (resolvedTitle ? `${resolvedTitle} · ${config.brand.name}` : `Category · ${config.brand.name}`);
  const seoDescription = categoryDetail?.category.seoDescription || resolvedDescription;

  usePageSeo({
    title: seoTitle,
    description: seoDescription,
    canonicalPath: `/category/${slug}`,
  });

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  // Unknown category (neither active in Firestore nor in configured taxonomy)
  if (!loading && !error && !categoryDetail && !navFallback && !pillarFallback) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <p className="font-mono-tabular text-xs text-[#9E7C4C]">Category Unavailable</p>
        <h1 className="mt-3 font-display text-4xl font-medium text-[#172B3A]">
          Category Not Found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
          The category <span className="font-mono-tabular text-[#172B3A]">/category/{slug}</span> is
          not active in the live catalogue.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}>
            Browse All Shop
          </Link>
          <Link to="/search" className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}>
            Search Catalogue
          </Link>
        </div>
      </section>
    );
  }

  const navSubcategories =
    categoryDetail && categoryDetail.subcategories.length > 0
      ? categoryDetail.subcategories.map((sub) => ({
          id: sub.id,
          label: sub.name,
          to: `/category/${sub.slug}`,
        }))
      : !categoryDetail && navFallback && !navFallback.subcategory
        ? navFallback.category.columns.flatMap((col) =>
            col.links
              .filter((l) => l.visible && l.to !== `/category/${slug}`)
              .map((l) => ({ id: l.id, label: l.label, to: l.to })),
          )
        : [];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#5B6066]">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/" className="hover:text-[#172B3A] hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/shop" className="hover:text-[#172B3A] hover:underline">
              Shop
            </Link>
          </li>
          {categoryDetail?.parentCategory && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  to={`/category/${categoryDetail.parentCategory.slug}`}
                  className="hover:text-[#172B3A] hover:underline"
                >
                  {categoryDetail.parentCategory.name}
                </Link>
              </li>
            </>
          )}
          {!categoryDetail && navFallback?.subcategory && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  to={navFallback.category.to}
                  className="hover:text-[#172B3A] hover:underline"
                >
                  {navFallback.category.label}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-[#172B3A]">
            {resolvedTitle || slug}
          </li>
        </ol>
      </nav>

      {/* Editorial Category Header */}
      <header className="mt-6 grid gap-8 border border-[#E2DDD3] bg-white p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
        <div className={heroImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6066]">
            <span>{categoryDetail ? 'Active Firestore Category' : 'Department Directory'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular text-[#9E7C4C]">/category/{slug}</span>
          </div>
          <h1 className="mt-3 font-display text-4xl font-medium tracking-tight text-[#172B3A] sm:text-5xl text-balance">
            {resolvedTitle || slug}
          </h1>
          {resolvedDescription && (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5B6066] sm:text-base">
              {resolvedDescription}
            </p>
          )}

          {/* Subcategory Navigation */}
          {navSubcategories.length > 0 && (
            <div className="mt-6 border-t border-[#E2DDD3] pt-5">
              <p className="text-xs font-medium text-[#5B6066]">Subcategories</p>
              <nav aria-label="Subcategories" className="mt-2.5 flex flex-wrap gap-2">
                {navSubcategories.map((sub) => (
                  <Link
                    key={sub.id}
                    to={sub.to}
                    className="inline-flex min-h-[38px] items-center border border-[#E2DDD3] bg-[#F6F4EF] px-3.5 text-xs font-medium text-[#172B3A] transition-colors hover:border-[#172B3A] hover:bg-white whitespace-nowrap"
                  >
                    {sub.label}
                  </Link>
                ))}
              </nav>
            </div>
          )}
        </div>

        {heroImageUrl && (
          <div className="lg:col-span-5">
            <SafeCatalogueImage
              src={heroImageUrl}
              alt={`${resolvedTitle || slug} editorial imagery`}
              aspectClassName="aspect-[4/3]"
              allowLocalAsset={isLocalFallbackHero}
              fallbackLabel={resolvedTitle || slug}
              eager
            />
          </div>
        )}
      </header>

      {/* Dynamic Product Listing */}
      <div className="mt-10">
        <ProductCatalogView
          products={productsData?.products ?? []}
          categories={productsData?.categories ?? []}
          pagination={productsData?.pagination ?? DEFAULT_PAGINATION}
          availableFacets={productsData?.availableFacets ?? []}
          loading={loading}
          error={error}
          onRetry={() => void loadCategoryData()}
          sort={sort}
          onSortChange={(nextSort) => updateParams({ sort: nextSort, page: '1' })}
          selectedAttrKey={attrKey}
          selectedAttrValue={attrValue}
          onAttributeFilterChange={(key, value) =>
            updateParams({ attrKey: key || null, attrValue: value || null, page: '1' })
          }
          onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          showCategoryFilter={false}
          emptyTitle={`No Published Products in ${resolvedTitle || 'This Category'} Yet`}
          emptyDescription={
            categoryDetail
              ? `No products are currently published under ${categoryDetail.category.name}. Once an administrator publishes items in this category, they will appear here.`
              : `This department is configured in VEYORA's storefront navigation and ready for live Firestore categories and published products.`
          }
        />
      </div>
    </section>
  );
}
