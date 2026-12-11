import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminCategories,
  fetchAdminProducts,
  setAdminProductStatus,
} from '../../services/catalogueApi';
import type {
  CategoryRecord,
  ProductRecord,
  ProductStatus,
} from '../../schemas/catalogue.schema';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { Button, buttonVariants } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { cn } from '../../lib/utils';

export function AdminCatalogueProductsPage() {
  const { verifiedSession, getFreshIdToken } = useAuth();
  const canWrite = Boolean(verifiedSession?.canWriteConfig);

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const [catRes, prodRes] = await Promise.all([
        fetchAdminCategories(token),
        fetchAdminProducts(token, {
          q: appliedSearch || undefined,
          status: statusFilter || undefined,
          categoryId: categoryFilter || undefined,
          page,
          pageSize: 20,
        }),
      ]);
      setCategories(catRes.categories);
      setProducts(prodRes.products);
      setPagination(prodRes.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [getFreshIdToken, appliedSearch, statusFilter, categoryFilter, page]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleStatusTransition = async (product: ProductRecord, nextStatus: ProductStatus) => {
    if (!canWrite) return;
    setMutatingId(product.id);
    setFeedback(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authentication session expired. Please sign in again.');
      const res = await setAdminProductStatus(token, product.id, nextStatus);
      setProducts((prev) => prev.map((item) => (item.id === product.id ? res.product : item)));
      setFeedback({
        kind: 'success',
        message: `Confirmed by server: “${res.product.name}” is now ${res.product.status}.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Firestore rejected the status change.',
      });
    } finally {
      setMutatingId(null);
    }
  };

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E2DDD3] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">/admin/catalogue/products</p>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Products
          </h1>
          <p className="mt-1 text-sm text-[#5B6066]">
            Create, edit, publish, unpublish, and archive VEYORA catalogue items.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/catalogue/categories"
            className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
          >
            Categories
          </Link>
          {canWrite && (
            <Link
              to="/admin/catalogue/products/new"
              className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Product
            </Link>
          )}
        </div>
      </div>

      {!canWrite && (
        <div className="flex items-start gap-3 border border-[#B89563] bg-white p-4 text-xs text-[#172B3A]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <p>
            Read-only mode ({verifiedSession?.role}). Only verified{' '}
            <span className="font-mono-tabular">admin</span> or{' '}
            <span className="font-mono-tabular">editor</span> accounts can create or modify
            products.
          </p>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'border px-4 py-3 text-xs leading-relaxed',
            feedback.kind === 'success'
              ? 'border-[#263D32] bg-[#EFF5F1] text-[#263D32]'
              : 'border-[#8C2D2D] bg-[#F9EFEF] text-[#8C2D2D]',
          )}
        >
          {feedback.message}
        </div>
      )}

      {/* Search & Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setAppliedSearch(searchTerm.trim());
        }}
        className="grid gap-3 border border-[#E2DDD3] bg-white p-4 md:grid-cols-12"
      >
        <div className="relative md:col-span-5">
          <label htmlFor="admin-prod-search" className="sr-only">
            Search products by name, slug, SKU, or brand
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]"
            aria-hidden="true"
          />
          <Input
            id="admin-prod-search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, SKU, slug, brand..."
            className="pl-9"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="admin-prod-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="admin-prod-status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as ProductStatus | '');
            }}
            className="h-11 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A]"
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="admin-prod-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="admin-prod-category"
            value={categoryFilter}
            onChange={(e) => {
              setPage(1);
              setCategoryFilter(e.target.value);
            }}
            className="h-11 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A]"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.parentCategoryId ? `↳ ${cat.name}` : cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1">
          <Button type="submit" variant="primary" className="w-full">
            Filter
          </Button>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-[#8C2D2D] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-xs text-[#8C2D2D]">{error}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadProducts()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {/* Products Table */}
      <div className="overflow-x-auto border border-[#E2DDD3] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[#5B6066]">
              <th className="px-4 py-3 font-semibold">Product</th>
              <th className="px-4 py-3 font-semibold">SKU</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Price</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2DDD3]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[#5B6066]">
                  Loading catalogue products from Firestore...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center">
                  <p className="font-medium text-[#172B3A]">No products found.</p>
                  <p className="mt-1 text-[#5B6066]">
                    Create your first category and product to populate the live VEYORA catalogue.
                  </p>
                </td>
              </tr>
            ) : (
              products.map((product) => {
                const isBusy = mutatingId === product.id;
                return (
                  <tr key={product.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 shrink-0">
                          <SafeCatalogueImage
                            src={product.imageUrls[0] ?? ''}
                            alt={product.name}
                            aspectClassName="aspect-square"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#172B3A]">{product.name}</p>
                          <p className="truncate font-mono-tabular text-[11px] text-[#5B6066]">
                            /{product.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[#172B3A] whitespace-nowrap">
                      {product.sku}
                    </td>
                    <td className="px-4 py-3 text-[#5B6066]">
                      {categoryNameById.get(product.categoryId) ?? product.categoryId}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[#172B3A] whitespace-nowrap">
                      <span>{formatInrAmount(product.sellingPrice)}</span>
                      {typeof product.compareAtPrice === 'number' &&
                        product.compareAtPrice > product.sellingPrice && (
                          <span className="ml-1.5 text-[11px] text-[#777777] line-through">
                            {formatInrAmount(product.compareAtPrice)}
                          </span>
                        )}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                      <span
                        className={
                          product.status === 'published'
                            ? 'font-medium text-[#263D32]'
                            : product.status === 'archived'
                              ? 'text-[#777777]'
                              : 'text-[#9E7C4C]'
                        }
                      >
                        {product.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {product.status === 'published' && (
                          <Link
                            to={`/products/${product.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[34px] items-center gap-1 border border-[#E2DDD3] px-2.5 text-[11px] font-medium text-[#172B3A] hover:border-[#172B3A]"
                          >
                            View
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        )}
                        <Link
                          to={`/admin/catalogue/products/${product.id}/edit`}
                          className="inline-flex min-h-[34px] items-center border border-[#E2DDD3] px-2.5 text-[11px] font-medium text-[#172B3A] hover:border-[#172B3A]"
                        >
                          Edit
                        </Link>
                        {canWrite && product.status !== 'published' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusTransition(product, 'published')}
                            className="min-h-[34px] border border-[#263D32] px-2.5 text-[11px] font-medium text-[#263D32] hover:bg-[#263D32] hover:text-white disabled:opacity-50 cursor-pointer"
                          >
                            Publish
                          </button>
                        )}
                        {canWrite && product.status === 'published' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusTransition(product, 'draft')}
                            className="min-h-[34px] border border-[#B89563] px-2.5 text-[11px] font-medium text-[#172B3A] hover:bg-[#F6F4EF] disabled:opacity-50 cursor-pointer"
                          >
                            Unpublish
                          </button>
                        )}
                        {canWrite && product.status !== 'archived' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusTransition(product, 'archived')}
                            className="min-h-[34px] border border-[#CCC4B6] px-2.5 text-[11px] font-medium text-[#5B6066] hover:border-[#8C2D2D] hover:text-[#8C2D2D] disabled:opacity-50 cursor-pointer"
                          >
                            Archive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasPrevPage}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </Button>
          <span className="font-mono-tabular text-xs text-[#5B6066]">
            Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} total)
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
