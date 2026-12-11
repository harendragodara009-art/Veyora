import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import {
  createAdminProduct,
  fetchAdminCategories,
  fetchAdminProductById,
  updateAdminProduct,
} from '../../services/catalogueApi';
import {
  isValidHttpsImageUrl,
  normalizeSku,
  productInputSchema,
  slugifyText,
  type CategoryRecord,
  type ProductAttribute,
  type ProductAvailability,
  type ProductStatus,
  type ProductVariant,
} from '../../schemas/catalogue.schema';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { cn } from '../../lib/utils';

interface ProductFormState {
  name: string;
  slug: string;
  sku: string;
  brand: string;
  categoryId: string;
  subcategoryId: string;
  shortDescription: string;
  fullDescription: string;
  imageUrls: string[];
  galleryImageUrls: string[];
  sellingPrice: string;
  compareAtPrice: string;
  currency: 'INR';
  status: ProductStatus;
  availability: ProductAvailability;
  attributes: ProductAttribute[];
  variants: ProductVariant[];
  seoTitle: string;
  seoDescription: string;
}

const INITIAL_FORM: ProductFormState = {
  name: '',
  slug: '',
  sku: '',
  brand: '',
  categoryId: '',
  subcategoryId: '',
  shortDescription: '',
  fullDescription: '',
  imageUrls: [],
  galleryImageUrls: [],
  sellingPrice: '',
  compareAtPrice: '',
  currency: 'INR',
  status: 'draft',
  availability: 'unspecified',
  attributes: [],
  variants: [],
  seoTitle: '',
  seoDescription: '',
};

export function AdminCatalogueProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { verifiedSession, getFreshIdToken } = useAuth();
  const canWrite = Boolean(verifiedSession?.canWriteConfig);

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [form, setForm] = useState<ProductFormState>(INITIAL_FORM);
  const [primaryImageInput, setPrimaryImageInput] = useState('');
  const [galleryImageInput, setGalleryImageInput] = useState('');
  const [imageUrlError, setImageUrlError] = useState<string | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authentication session expired. Please sign in again.');

      const catRes = await fetchAdminCategories(token);
      setCategories(catRes.categories);

      if (id) {
        const prodRes = await fetchAdminProductById(token, id);
        const p = prodRes.product;
        setForm({
          name: p.name,
          slug: p.slug,
          sku: p.sku,
          brand: p.brand,
          categoryId: p.categoryId,
          subcategoryId: p.subcategoryId ?? '',
          shortDescription: p.shortDescription,
          fullDescription: p.fullDescription,
          imageUrls: p.imageUrls,
          galleryImageUrls: p.galleryImageUrls,
          sellingPrice: String(p.sellingPrice),
          compareAtPrice: p.compareAtPrice !== null ? String(p.compareAtPrice) : '',
          currency: p.currency,
          status: p.status,
          availability: p.availability,
          attributes: p.attributes,
          variants: p.variants,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
        });
      }
      setIsDirty(false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load product data.');
    } finally {
      setLoading(false);
    }
  }, [getFreshIdToken, id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const setField = <K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
    setFeedback(null);
  };

  const topLevelCategories = useMemo(
    () => categories.filter((c) => c.parentCategoryId === null),
    [categories],
  );

  const childCategories = useMemo(
    () => categories.filter((c) => c.parentCategoryId === form.categoryId),
    [categories, form.categoryId],
  );

  const handleAddImageUrl = (target: 'imageUrls' | 'galleryImageUrls') => {
    const raw = (target === 'imageUrls' ? primaryImageInput : galleryImageInput).trim();
    if (!raw) return;
    if (!isValidHttpsImageUrl(raw)) {
      setImageUrlError('Image URL must be a valid HTTPS URL (data URIs and non-HTTPS links are rejected).');
      return;
    }
    const maxAllowed = target === 'imageUrls' ? 6 : 12;
    if (form[target].length >= maxAllowed) {
      setImageUrlError(`Maximum ${maxAllowed} images allowed in this list.`);
      return;
    }
    if (form[target].includes(raw)) {
      setImageUrlError('This image URL is already added.');
      return;
    }

    setImageUrlError(null);
    setField(target, [...form[target], raw]);
    if (target === 'imageUrls') setPrimaryImageInput('');
    else setGalleryImageInput('');
  };

  const handleRemoveImageUrl = (target: 'imageUrls' | 'galleryImageUrls', idx: number) => {
    setField(
      target,
      form[target].filter((_, i) => i !== idx),
    );
  };

  const buildPayload = (statusOverride?: ProductStatus) => {
    const sellingPriceNum = Number(form.sellingPrice);
    const compareAtNum =
      form.compareAtPrice.trim().length > 0 ? Number(form.compareAtPrice) : null;

    return {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      sku: normalizeSku(form.sku),
      brand: form.brand.trim(),
      categoryId: form.categoryId.trim(),
      subcategoryId: form.subcategoryId.trim() || null,
      shortDescription: form.shortDescription.trim(),
      fullDescription: form.fullDescription.trim(),
      imageUrls: form.imageUrls,
      galleryImageUrls: form.galleryImageUrls,
      sellingPrice: sellingPriceNum,
      compareAtPrice: compareAtNum,
      currency: form.currency,
      status: statusOverride ?? form.status,
      availability: form.availability,
      attributes: form.attributes
        .map((a) => ({ key: a.key.trim(), value: a.value.trim() }))
        .filter((a) => a.key.length > 0 || a.value.length > 0),
      variants: form.variants,
      seoTitle: form.seoTitle.trim(),
      seoDescription: form.seoDescription.trim(),
    };
  };

  const handleSave = async (statusOverride?: ProductStatus) => {
    if (!canWrite) return;
    setFeedback(null);

    const payload = buildPayload(statusOverride);
    const parsed = productInputSchema.safeParse(payload);
    if (!parsed.success) {
      setFeedback({
        kind: 'error',
        message: parsed.error.issues[0]?.message ?? 'Please review the product form errors.',
      });
      return;
    }

    setSaving(true);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authentication session expired. Please sign in again.');

      if (isEditing && id) {
        const res = await updateAdminProduct(token, id, parsed.data);
        setForm((prev) => ({ ...prev, status: res.product.status }));
        setIsDirty(false);
        setFeedback({
          kind: 'success',
          message: `Confirmed by server: “${res.product.name}” saved to Firestore (${res.product.status}).`,
        });
      } else {
        const res = await createAdminProduct(token, parsed.data);
        setIsDirty(false);
        navigate(`/admin/catalogue/products/${res.product.id}/edit`, { replace: true });
        setFeedback({
          kind: 'success',
          message: `Confirmed by server: “${res.product.name}” created in Firestore (${res.product.status}).`,
        });
      }
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Firestore rejected the product save operation.',
      });
    } finally {
      setSaving(false);
    }
  };

  const parsedSellingPrice = Number(form.sellingPrice);
  const parsedCompareAtPrice =
    form.compareAtPrice.trim().length > 0 ? Number(form.compareAtPrice) : null;
  const compareAtWarning =
    parsedCompareAtPrice !== null &&
    !Number.isNaN(parsedSellingPrice) &&
    parsedCompareAtPrice <= parsedSellingPrice;

  if (loading) {
    return (
      <div className="border border-[#E2DDD3] bg-white p-10 text-center text-sm text-[#5B6066]">
        Loading product editor...
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 border-b border-[#E2DDD3] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to="/admin/catalogue/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Products
          </Link>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#172B3A] sm:text-4xl">
            {isEditing ? 'Edit Product' : 'Create Product'}
          </h1>
          <p className="mt-1 text-xs text-[#5B6066]">
            {isDirty ? 'Unsaved draft changes in editor.' : 'All fields synchronized with last confirmed save.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" aria-hidden="true" />
            Preview Storefront
          </Button>
          {canWrite && (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => void handleSave('draft')}
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving
                  ? 'Saving...'
                  : form.status === 'published'
                    ? 'Save & Publish'
                    : 'Save Product'}
              </Button>
            </>
          )}
        </div>
      </div>

      {!canWrite && (
        <div className="flex items-start gap-3 border border-[#B89563] bg-white p-4 text-xs text-[#172B3A]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <p>
            Read-only access ({verifiedSession?.role}). Only verified{' '}
            <span className="font-mono-tabular">admin</span> or{' '}
            <span className="font-mono-tabular">editor</span> accounts can save products.
          </p>
        </div>
      )}

      {loadError && (
        <div role="alert" className="border border-[#8C2D2D] bg-[#F9EFEF] p-4 text-xs text-[#8C2D2D]">
          {loadError}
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
        className="space-y-8"
      >
        {/* 1. Basic Information */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            1. Basic Information
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="prod-name" className="block text-xs font-medium text-[#172B3A]">
                Product Name *
              </label>
              <Input
                id="prod-name"
                required
                disabled={!canWrite}
                value={form.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setField('name', val);
                  if (!isEditing && !form.slug) {
                    setForm((prev) => ({ ...prev, name: val, slug: slugifyText(val) }));
                  }
                }}
                placeholder="e.g. Handloom Linen Overshirt"
                className="mt-1.5"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="prod-slug" className="block text-xs font-medium text-[#172B3A]">
                  URL Slug *
                </label>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => setField('slug', slugifyText(form.name))}
                    className="text-[11px] text-[#9E7C4C] hover:underline cursor-pointer"
                  >
                    Generate from name
                  </button>
                )}
              </div>
              <Input
                id="prod-slug"
                required
                disabled={!canWrite}
                value={form.slug}
                onChange={(e) => setField('slug', e.target.value.toLowerCase())}
                placeholder="handloom-linen-overshirt"
                className="mt-1.5 font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-[#172B3A]">
                SKU *
              </label>
              <Input
                id="prod-sku"
                required
                disabled={!canWrite}
                value={form.sku}
                onChange={(e) => setField('sku', e.target.value.toUpperCase())}
                placeholder="VEY-FSH-001"
                className="mt-1.5 font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="prod-brand" className="block text-xs font-medium text-[#172B3A]">
                Brand (optional)
              </label>
              <Input
                id="prod-brand"
                disabled={!canWrite}
                value={form.brand}
                onChange={(e) => setField('brand', e.target.value)}
                placeholder="VEYORA"
                className="mt-1.5"
              />
            </div>
          </div>
        </section>

        {/* 2. Category */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">2. Category</h2>
          {categories.length === 0 ? (
            <p className="text-xs text-[#8C2D2D]">
              No categories exist in Firestore yet.{' '}
              <Link to="/admin/catalogue/categories" className="underline">
                Create a category first
              </Link>{' '}
              before creating a product.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="prod-category" className="block text-xs font-medium text-[#172B3A]">
                  Primary Category *
                </label>
                <select
                  id="prod-category"
                  required
                  disabled={!canWrite}
                  value={form.categoryId}
                  onChange={(e) => {
                    setField('categoryId', e.target.value);
                    setField('subcategoryId', '');
                  }}
                  className="mt-1.5 h-11 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A]"
                >
                  <option value="">Select primary category...</option>
                  {(topLevelCategories.length > 0 ? topLevelCategories : categories).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} {!cat.isActive ? '(Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-subcategory" className="block text-xs font-medium text-[#172B3A]">
                  Subcategory (optional)
                </label>
                <select
                  id="prod-subcategory"
                  disabled={!canWrite || childCategories.length === 0}
                  value={form.subcategoryId}
                  onChange={(e) => setField('subcategoryId', e.target.value)}
                  className="mt-1.5 h-11 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] disabled:bg-[#F6F4EF]"
                >
                  <option value="">
                    {childCategories.length === 0
                      ? 'No child subcategories under selected category'
                      : 'None'}
                  </option>
                  {childCategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} {!sub.isActive ? '(Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {/* 3. Product Description */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            3. Product Description
          </h2>
          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="prod-short-desc" className="font-medium text-[#172B3A]">
                Short Description * (10–300 chars)
              </label>
              <span className="font-mono-tabular text-[#5B6066]">
                {form.shortDescription.length}/300
              </span>
            </div>
            <textarea
              id="prod-short-desc"
              required
              rows={2}
              maxLength={300}
              disabled={!canWrite}
              value={form.shortDescription}
              onChange={(e) => setField('shortDescription', e.target.value)}
              placeholder="Concise one-sentence summary shown on catalogue cards and PDP lead."
              className="mt-1.5 w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2.5 text-sm text-[#202326]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="prod-full-desc" className="font-medium text-[#172B3A]">
                Full Description * (20–5000 chars)
              </label>
              <span className="font-mono-tabular text-[#5B6066]">
                {form.fullDescription.length}/5000
              </span>
            </div>
            <textarea
              id="prod-full-desc"
              required
              rows={6}
              maxLength={5000}
              disabled={!canWrite}
              value={form.fullDescription}
              onChange={(e) => setField('fullDescription', e.target.value)}
              placeholder="Detailed material, construction, fit, dimensions, and care description."
              className="mt-1.5 w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2.5 text-sm text-[#202326]"
            />
          </div>
        </section>

        {/* 4. Images */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#172B3A]">4. Images</h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              Supply verified HTTPS image URLs (Cloudinary integration arrives in a later phase).
              Published products require at least one primary HTTPS image.
            </p>
          </div>

          {imageUrlError && (
            <p role="alert" className="text-xs text-[#8C2D2D]">
              {imageUrlError}
            </p>
          )}

          {/* Primary Image URLs */}
          <div className="space-y-3">
            <label htmlFor="prod-primary-img-input" className="block text-xs font-medium text-[#172B3A]">
              Primary Product Images (up to 6)
            </label>
            {canWrite && (
              <div className="flex gap-2">
                <Input
                  id="prod-primary-img-input"
                  type="url"
                  value={primaryImageInput}
                  onChange={(e) => setPrimaryImageInput(e.target.value)}
                  placeholder="https://example.com/product-main.jpg"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleAddImageUrl('imageUrls')}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
            )}

            {form.imageUrls.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-3 md:grid-cols-4">
                {form.imageUrls.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="border border-[#E2DDD3] bg-[#F6F4EF] p-2">
                    <SafeCatalogueImage
                      src={url}
                      alt={`Primary preview ${idx + 1}`}
                      aspectClassName="aspect-[3/4]"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-mono-tabular text-[#5B6066]">
                        {idx === 0 ? 'Main' : `Primary #${idx + 1}`}
                      </span>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => handleRemoveImageUrl('imageUrls', idx)}
                          aria-label={`Remove primary image ${idx + 1}`}
                          className="text-[#8C2D2D] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Additional Gallery Image URLs */}
          <div className="space-y-3 border-t border-[#E2DDD3] pt-4">
            <label htmlFor="prod-gallery-img-input" className="block text-xs font-medium text-[#172B3A]">
              Additional Gallery Images (optional, up to 12)
            </label>
            {canWrite && (
              <div className="flex gap-2">
                <Input
                  id="prod-gallery-img-input"
                  type="url"
                  value={galleryImageInput}
                  onChange={(e) => setGalleryImageInput(e.target.value)}
                  placeholder="https://example.com/product-detail.jpg"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleAddImageUrl('galleryImageUrls')}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
            )}

            {form.galleryImageUrls.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-4 md:grid-cols-6">
                {form.galleryImageUrls.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="border border-[#E2DDD3] bg-[#F6F4EF] p-2">
                    <SafeCatalogueImage
                      src={url}
                      alt={`Gallery preview ${idx + 1}`}
                      aspectClassName="aspect-square"
                    />
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => handleRemoveImageUrl('galleryImageUrls', idx)}
                        className="mt-1.5 w-full text-center text-[11px] text-[#8C2D2D] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. Pricing & Availability */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            5. Pricing &amp; Availability
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-[#172B3A]">
                Selling Price (INR) *
              </label>
              <Input
                id="prod-price"
                type="number"
                step="0.01"
                min={0}
                required
                disabled={!canWrite}
                value={form.sellingPrice}
                onChange={(e) => setField('sellingPrice', e.target.value)}
                placeholder="4800"
                className="mt-1.5 font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="prod-compare-price" className="block text-xs font-medium text-[#172B3A]">
                Compare-At Price (optional)
              </label>
              <Input
                id="prod-compare-price"
                type="number"
                step="0.01"
                min={0}
                disabled={!canWrite}
                value={form.compareAtPrice}
                onChange={(e) => setField('compareAtPrice', e.target.value)}
                placeholder="Must exceed selling price"
                className="mt-1.5 font-mono-tabular"
              />
              {compareAtWarning && (
                <p className="mt-1 text-[11px] text-[#8C2D2D]">
                  Compare-at price must be strictly greater than selling price.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="prod-currency" className="block text-xs font-medium text-[#172B3A]">
                Currency
              </label>
              <Input
                id="prod-currency"
                disabled
                value={form.currency}
                className="mt-1.5 bg-[#F6F4EF] font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="prod-availability" className="block text-xs font-medium text-[#172B3A]">
                Availability (Separate from Status)
              </label>
              <select
                id="prod-availability"
                disabled={!canWrite}
                value={form.availability}
                onChange={(e) => setField('availability', e.target.value as ProductAvailability)}
                className="mt-1.5 h-11 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A]"
              >
                <option value="unspecified">Unspecified (Hidden on storefront)</option>
                <option value="in_stock">In Stock</option>
                <option value="out_of_stock">Currently Unavailable</option>
              </select>
            </div>
          </div>
        </section>

        {/* 6. Attributes & Variants */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-6">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            6. Attributes &amp; Variants
          </h2>

          {/* Attributes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#172B3A]">
                Product Attributes (used for PDP specifications and storefront filtering)
              </p>
              {canWrite && form.attributes.length < 20 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setField('attributes', [...form.attributes, { key: '', value: '' }])
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Attribute
                </Button>
              )}
            </div>

            {form.attributes.map((attr, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <Input
                    disabled={!canWrite}
                    value={attr.key}
                    onChange={(e) => {
                      const next = [...form.attributes];
                      next[idx] = { ...next[idx], key: e.target.value };
                      setField('attributes', next);
                    }}
                    placeholder="Attribute (e.g. Material)"
                  />
                </div>
                <div className="sm:col-span-6">
                  <Input
                    disabled={!canWrite}
                    value={attr.value}
                    onChange={(e) => {
                      const next = [...form.attributes];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setField('attributes', next);
                    }}
                    placeholder="Value (e.g. 100% Handloom Linen)"
                  />
                </div>
                <div className="sm:col-span-1 flex items-center justify-end">
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() =>
                        setField(
                          'attributes',
                          form.attributes.filter((_, i) => i !== idx),
                        )
                      }
                      aria-label={`Remove attribute row ${idx + 1}`}
                      className="inline-flex h-10 w-10 items-center justify-center border border-[#E2DDD3] text-[#8C2D2D] hover:bg-[#F9EFEF] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Optional Variants */}
          <div className="space-y-3 border-t border-[#E2DDD3] pt-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#172B3A]">
                Available Variants (optional — shown on PDP only when configured)
              </p>
              {canWrite && form.variants.length < 30 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setField('variants', [
                      ...form.variants,
                      {
                        id: `var_${Date.now()}_${form.variants.length + 1}`,
                        label: '',
                        sku: form.sku ? `${normalizeSku(form.sku)}-V${form.variants.length + 1}` : '',
                        optionName: 'Size',
                        optionValue: '',
                        priceOverride: null,
                        availability: 'unspecified',
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Variant
                </Button>
              )}
            </div>

            {form.variants.map((variant, idx) => (
              <div
                key={variant.id}
                className="grid gap-3 border border-[#E2DDD3] bg-[#F6F4EF] p-4 sm:grid-cols-6"
              >
                <Input
                  disabled={!canWrite}
                  value={variant.label}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = { ...next[idx], label: e.target.value };
                    setField('variants', next);
                  }}
                  placeholder="Label (e.g. Medium)"
                />
                <Input
                  disabled={!canWrite}
                  value={variant.optionName}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = { ...next[idx], optionName: e.target.value };
                    setField('variants', next);
                  }}
                  placeholder="Option (e.g. Size)"
                />
                <Input
                  disabled={!canWrite}
                  value={variant.optionValue}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = { ...next[idx], optionValue: e.target.value };
                    setField('variants', next);
                  }}
                  placeholder="Value (e.g. M)"
                />
                <Input
                  disabled={!canWrite}
                  value={variant.sku}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = { ...next[idx], sku: e.target.value.toUpperCase() };
                    setField('variants', next);
                  }}
                  placeholder="Variant SKU"
                  className="font-mono-tabular"
                />
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={!canWrite}
                  value={variant.priceOverride ?? ''}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[idx] = {
                      ...next[idx],
                      priceOverride: e.target.value ? Number(e.target.value) : null,
                    };
                    setField('variants', next);
                  }}
                  placeholder="Price override"
                  className="font-mono-tabular"
                />
                <div className="flex items-center justify-end gap-2">
                  <select
                    disabled={!canWrite}
                    value={variant.availability}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = {
                        ...next[idx],
                        availability: e.target.value as ProductAvailability,
                      };
                      setField('variants', next);
                    }}
                    className="h-11 flex-1 border border-[#CCC4B6] bg-white px-2 text-xs"
                  >
                    <option value="unspecified">Unspecified</option>
                    <option value="in_stock">In Stock</option>
                    <option value="out_of_stock">Unavailable</option>
                  </select>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() =>
                        setField(
                          'variants',
                          form.variants.filter((_, i) => i !== idx),
                        )
                      }
                      aria-label={`Remove variant ${idx + 1}`}
                      className="inline-flex h-11 w-10 items-center justify-center border border-[#CCC4B6] bg-white text-[#8C2D2D] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 7. SEO */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">7. SEO</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="prod-seo-title" className="block text-xs font-medium text-[#172B3A]">
                SEO Title (max 120)
              </label>
              <Input
                id="prod-seo-title"
                maxLength={120}
                disabled={!canWrite}
                value={form.seoTitle}
                onChange={(e) => setField('seoTitle', e.target.value)}
                placeholder={`${form.name || 'Product Name'} · VEYORA`}
                className="mt-1.5"
              />
            </div>

            <div>
              <label htmlFor="prod-seo-desc" className="block text-xs font-medium text-[#172B3A]">
                SEO Description (max 200)
              </label>
              <Input
                id="prod-seo-desc"
                maxLength={200}
                disabled={!canWrite}
                value={form.seoDescription}
                onChange={(e) => setField('seoDescription', e.target.value)}
                placeholder="Search snippet description..."
                className="mt-1.5"
              />
            </div>
          </div>
        </section>

        {/* 8. Publishing Status */}
        <section className="border border-[#E2DDD3] bg-white p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            8. Publishing Status
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {(['draft', 'published', 'archived'] as const).map((statusOption) => (
              <label
                key={statusOption}
                className={cn(
                  'flex cursor-pointer items-start gap-3 border p-4 text-xs transition-colors',
                  form.status === statusOption
                    ? 'border-[#172B3A] bg-[#F6F4EF]'
                    : 'border-[#E2DDD3] bg-white',
                )}
              >
                <input
                  type="radio"
                  name="product-status"
                  disabled={!canWrite}
                  checked={form.status === statusOption}
                  onChange={() => setField('status', statusOption)}
                  className="mt-0.5 accent-[#172B3A]"
                />
                <div>
                  <p className="font-semibold capitalize text-[#172B3A]">{statusOption}</p>
                  <p className="mt-1 text-[#5B6066]">
                    {statusOption === 'draft'
                      ? 'Visible only inside the Admin Portal.'
                      : statusOption === 'published'
                        ? 'Publicly discoverable on Storefront, Categories, and Search.'
                        : 'Hidden from public storefront while preserving history.'}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </section>
      </form>

      {/* Pre-Publish Storefront Preview Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Storefront product preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-[#E2DDD3] bg-[#F6F4EF] p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-4">
              <div>
                <p className="font-mono-tabular text-xs text-[#9E7C4C]">
                  Pre-Publish Storefront Preview ({form.status})
                </p>
                <h2 className="mt-1 font-display text-2xl font-medium text-[#172B3A]">
                  {form.name || 'Untitled Product'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview"
                className="inline-flex h-10 w-10 items-center justify-center border border-[#E2DDD3] bg-white text-[#172B3A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-12">
              <div className="md:col-span-6">
                <SafeCatalogueImage
                  src={form.imageUrls[0] ?? ''}
                  alt={form.name || 'Product preview'}
                  aspectClassName="aspect-[3/4]"
                />
              </div>
              <div className="border border-[#E2DDD3] bg-white p-5 md:col-span-6">
                <p className="text-xs text-[#5B6066]">
                  {categories.find((c) => c.id === form.categoryId)?.name ?? 'Category'}
                  {form.brand ? ` · ${form.brand}` : ''}
                </p>
                <h3 className="mt-2 font-display text-3xl font-medium text-[#172B3A]">
                  {form.name || 'Untitled Product'}
                </h3>
                <div className="mt-4 flex items-baseline gap-2.5 border-b border-[#E2DDD3] pb-4">
                  <span className="font-mono-tabular text-xl font-medium text-[#172B3A]">
                    {!Number.isNaN(parsedSellingPrice) && form.sellingPrice !== ''
                      ? formatInrAmount(parsedSellingPrice)
                      : '₹0'}
                  </span>
                  {parsedCompareAtPrice !== null &&
                    !Number.isNaN(parsedSellingPrice) &&
                    parsedCompareAtPrice > parsedSellingPrice && (
                      <span className="font-mono-tabular text-sm text-[#777777] line-through">
                        {formatInrAmount(parsedCompareAtPrice)}
                      </span>
                    )}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-[#202326]">
                  {form.shortDescription || 'Short description will appear here.'}
                </p>
                <p className="mt-4 whitespace-pre-line text-xs leading-relaxed text-[#5B6066]">
                  {form.fullDescription || 'Full description will appear here.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
