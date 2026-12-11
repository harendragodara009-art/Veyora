import { ArrowLeft, ArrowRight, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import type {
  PaginatedResult,
  ProductSortOption,
  PublicCategory,
  PublicProduct,
} from '../../schemas/catalogue.schema';
import { Button, buttonVariants } from '../ui/button';
import { cn } from '../../lib/utils';
import { ProductCard } from './ProductCard';

interface ProductCatalogViewProps {
  products: PublicProduct[];
  categories: PublicCategory[];
  pagination: PaginatedResult<PublicProduct>['pagination'];
  availableFacets: Array<{ key: string; values: string[] }>;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  sort: ProductSortOption;
  onSortChange: (nextSort: ProductSortOption) => void;
  selectedCategorySlug?: string;
  onCategoryFilterChange?: (slug: string) => void;
  selectedAttrKey: string;
  selectedAttrValue: string;
  onAttributeFilterChange: (key: string, value: string) => void;
  onPageChange: (nextPage: number) => void;
  emptyTitle: string;
  emptyDescription: string;
  showCategoryFilter?: boolean;
}

export function ProductCatalogView({
  products,
  categories,
  pagination,
  availableFacets,
  loading,
  error,
  onRetry,
  sort,
  onSortChange,
  selectedCategorySlug = '',
  onCategoryFilterChange,
  selectedAttrKey,
  selectedAttrValue,
  onAttributeFilterChange,
  onPageChange,
  emptyTitle,
  emptyDescription,
  showCategoryFilter = true,
}: ProductCatalogViewProps) {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const topLevelCategories = categories.filter((c) => c.parentCategoryId === null);

  return (
    <div className="space-y-8">
      {/* Toolbar: Category Filter Buttons, Attribute Filter, Sort */}
      <div className="flex flex-col gap-4 border-y border-[#E2DDD3] py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {showCategoryFilter && onCategoryFilterChange && topLevelCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
              <button
                type="button"
                onClick={() => onCategoryFilterChange('')}
                className={cn(
                  'min-h-[40px] border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  selectedCategorySlug === ''
                    ? 'border-[#172B3A] bg-[#172B3A] text-white'
                    : 'border-[#E2DDD3] bg-white text-[#172B3A] hover:border-[#172B3A]',
                )}
              >
                All Categories
              </button>
              {topLevelCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategoryFilterChange(cat.slug)}
                  className={cn(
                    'min-h-[40px] border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    selectedCategorySlug === cat.slug
                      ? 'border-[#172B3A] bg-[#172B3A] text-white'
                      : 'border-[#E2DDD3] bg-white text-[#172B3A] hover:border-[#172B3A]',
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {availableFacets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#5B6066]">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Attribute</span>
              </span>
              <label htmlFor="catalogue-attribute-filter" className="sr-only">
                Filter by product attribute
              </label>
              <select
                id="catalogue-attribute-filter"
                value={selectedAttrKey && selectedAttrValue ? `${selectedAttrKey}:::${selectedAttrValue}` : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) {
                    onAttributeFilterChange('', '');
                  } else {
                    const [k, v] = val.split(':::');
                    onAttributeFilterChange(k ?? '', v ?? '');
                  }
                }}
                className="min-h-[40px] border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B3A]"
              >
                <option value="">All Attributes</option>
                {availableFacets.map((facet) => (
                  <optgroup key={facet.key} label={facet.key}>
                    {facet.values.map((val) => (
                      <option key={`${facet.key}-${val}`} value={`${facet.key}:::${val}`}>
                        {facet.key}: {val}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
          <p className="font-mono-tabular text-xs text-[#5B6066]">
            {loading
              ? 'Loading catalogue...'
              : `${pagination.totalItems} ${pagination.totalItems === 1 ? 'piece' : 'pieces'}`}
          </p>

          <div className="flex items-center gap-2">
            <label htmlFor="catalogue-sort-select" className="text-xs text-[#5B6066] whitespace-nowrap">
              Sort by
            </label>
            <select
              id="catalogue-sort-select"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as ProductSortOption)}
              className="min-h-[40px] border border-[#CCC4B6] bg-white px-3 text-xs font-medium text-[#172B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B3A]"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
              <option value="name_desc">Name: Z to A</option>
            </select>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-4 border border-[#8C2D2D] bg-white p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-semibold text-[#8C2D2D]">Unable to Load Catalogue</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">{error}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && !error && (
        <div
          aria-label="Loading products"
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="border border-[#E2DDD3] bg-white">
              <div className="aspect-[3/4] animate-pulse bg-[#EAE5DC]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-24 animate-pulse bg-[#EAE5DC]" />
                <div className="h-5 w-3/4 animate-pulse bg-[#EAE5DC]" />
                <div className="h-3 w-full animate-pulse bg-[#EAE5DC]" />
                <div className="h-4 w-20 animate-pulse bg-[#EAE5DC]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product Grid */}
      {!loading && !error && products.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={categoryMap.get(product.categoryId)}
              subcategoryName={
                product.subcategoryId ? categoryMap.get(product.subcategoryId) : undefined
              }
            />
          ))}
        </div>
      )}

      {/* Honest Empty State (Zero Fake Products) */}
      {!loading && !error && products.length === 0 && (
        <div className="border border-[#E2DDD3] bg-white px-6 py-14 text-center sm:px-12">
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">Published Catalogue</p>
          <h2 className="mt-3 font-display text-3xl font-medium text-[#172B3A]">
            {emptyTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#5B6066]">
            {emptyDescription}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {(selectedCategorySlug || selectedAttrKey) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (onCategoryFilterChange) onCategoryFilterChange('');
                  onAttributeFilterChange('', '');
                }}
              >
                Clear Active Filters
              </Button>
            )}
            <Link to="/search" className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}>
              Search Catalogue
            </Link>
            <Link to="/" className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}>
              Return Home
            </Link>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {!loading && !error && pagination.totalPages > 1 && (
        <nav
          aria-label="Catalogue pagination"
          className="flex items-center justify-between border-t border-[#E2DDD3] pt-6"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasPrevPage}
            onClick={() => onPageChange(pagination.page - 1)}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </Button>

          <span className="font-mono-tabular text-xs text-[#5B6066]">
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasNextPage}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}
