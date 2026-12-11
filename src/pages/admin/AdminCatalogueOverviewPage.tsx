import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FolderTree, Package, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminCategories, fetchAdminProducts } from '../../services/catalogueApi';
import {
  INITIAL_CATEGORY_STRUCTURE,
  type CategoryRecord,
  type ProductRecord,
} from '../../schemas/catalogue.schema';
import { Button, buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';

export function AdminCatalogueOverviewPage() {
  const { verifiedSession, getFreshIdToken } = useAuth();
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canWrite = Boolean(verifiedSession?.canWriteConfig);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) {
        throw new Error('Authentication session expired. Sign in again to load catalogue data.');
      }
      const [catRes, prodRes] = await Promise.all([
        fetchAdminCategories(token),
        fetchAdminProducts(token, { page: 1, pageSize: 50 }),
      ]);
      setCategories(catRes.categories);
      setProducts(prodRes.products);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load catalogue summary from Firestore.',
      );
    } finally {
      setLoading(false);
    }
  }, [getFreshIdToken]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const activeCategoriesCount = categories.filter((c) => c.isActive).length;
  const publishedProductsCount = products.filter((p) => p.status === 'published').length;
  const draftProductsCount = products.filter((p) => p.status === 'draft').length;
  const archivedProductsCount = products.filter((p) => p.status === 'archived').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E2DDD3] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">Phase 05 · Dynamic Catalogue</p>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Catalogue Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5B6066]">
            Manage Firestore-backed categories and multi-category products with strict Zod
            validation, verified Custom Claims RBAC, and immutable audit logging.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/catalogue/categories"
            className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
          >
            <FolderTree className="h-4 w-4" aria-hidden="true" />
            Manage Categories
          </Link>
          {canWrite && (
            <Link
              to="/admin/catalogue/products/new"
              className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Product
            </Link>
          )}
        </div>
      </div>

      {!canWrite && (
        <div className="flex items-start gap-3 border border-[#B89563] bg-white p-4 text-xs leading-relaxed text-[#172B3A]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <p>
            Your verified role is <span className="font-mono-tabular font-semibold">{verifiedSession?.role}</span>.
            You have read-only access to the catalogue. Creating, editing, publishing, or archiving
            requires an <span className="font-mono-tabular">admin</span> or{' '}
            <span className="font-mono-tabular">editor</span> Custom Claim.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-4 border border-[#8C2D2D] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="text-xs leading-relaxed text-[#8C2D2D]">
            <p className="font-semibold">Firestore Access or Setup Notice</p>
            <p className="mt-1">{error}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadSummary()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {/* Summary Metrics (Strict Tabular Numerals, Real Live Counts Only) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Categories</p>
          <p className="mt-2 font-mono-tabular text-3xl font-medium text-[#172B3A]">
            {loading ? '—' : categories.length}
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-[#5B6066]">
            {loading ? 'Loading...' : `${activeCategoriesCount} active`}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Published Products</p>
          <p className="mt-2 font-mono-tabular text-3xl font-medium text-[#263D32]">
            {loading ? '—' : publishedProductsCount}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">Visible on storefront</p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Draft Products</p>
          <p className="mt-2 font-mono-tabular text-3xl font-medium text-[#172B3A]">
            {loading ? '—' : draftProductsCount}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">Restricted to admin portal</p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Archived Products</p>
          <p className="mt-2 font-mono-tabular text-3xl font-medium text-[#5B6066]">
            {loading ? '—' : archivedProductsCount}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">Hidden from public discovery</p>
        </div>
      </div>

      {/* Navigation Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-[#E2DDD3] bg-white p-6">
          <div className="flex items-center gap-2 text-xs text-[#9E7C4C]">
            <Package className="h-4 w-4" aria-hidden="true" />
            <span>/admin/catalogue/products</span>
          </div>
          <h2 className="mt-3 font-display text-2xl font-medium text-[#172B3A]">
            Product Management
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
            Author multi-section products with HTTPS image galleries, truthful INR pricing,
            attributes, optional variants, SEO metadata, draft previews, and publish/archive controls.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/admin/catalogue/products"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A] hover:underline"
            >
              Open Products Table
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-6">
          <div className="flex items-center gap-2 text-xs text-[#9E7C4C]">
            <FolderTree className="h-4 w-4" aria-hidden="true" />
            <span>/admin/catalogue/categories</span>
          </div>
          <h2 className="mt-3 font-display text-2xl font-medium text-[#172B3A]">
            Category Hierarchy
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
            Create top-level departments and nested subcategories, control display order, toggle
            storefront visibility, and preview live category landing pages.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/admin/catalogue/categories"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A] hover:underline"
            >
              Open Category Manager
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Reference Department Structure (Never Auto-Seeded) */}
      <div className="border border-[#E2DDD3] bg-white p-6">
        <h2 className="text-xs font-semibold tracking-wider text-[#9E7C4C]">
          Recommended Initial Department Taxonomy (Manual Creation Only)
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
          No example categories or products are ever auto-inserted into production Firestore. When
          ready, create these top-level categories in Category Manager to match VEYORA&apos;s
          navigation architecture:
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {INITIAL_CATEGORY_STRUCTURE.map((dept) => {
            const exists = categories.some((c) => c.slug === dept.slug);
            return (
              <div key={dept.slug} className="border border-[#E2DDD3] bg-[#F6F4EF] p-3.5 text-xs">
                <p className="font-semibold text-[#172B3A]">{dept.name}</p>
                <p className="mt-0.5 font-mono-tabular text-[11px] text-[#5B6066]">/{dept.slug}</p>
                <p className="mt-2 text-[11px] text-[#5B6066]">
                  {exists ? 'Created in Firestore' : 'Not yet created'}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
