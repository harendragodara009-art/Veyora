import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createAdminCategory,
  fetchAdminCategories,
  toggleAdminCategoryActive,
  updateAdminCategory,
} from '../../services/catalogueApi';
import {
  categoryInputSchema,
  isValidHttpsImageUrl,
  slugifyText,
  type CategoryRecord,
} from '../../schemas/catalogue.schema';
import { SafeCatalogueImage } from '../../components/catalogue/SafeCatalogueImage';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { cn } from '../../lib/utils';

interface CategoryFormState {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  parentCategoryId: string;
  displayOrder: string;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
}

const EMPTY_FORM: CategoryFormState = {
  name: '',
  slug: '',
  description: '',
  imageUrl: '',
  parentCategoryId: '',
  displayOrder: '0',
  isActive: true,
  seoTitle: '',
  seoDescription: '',
};

export function AdminCatalogueCategoriesPage() {
  const { verifiedSession, getFreshIdToken } = useAuth();
  const canWrite = Boolean(verifiedSession?.canWriteConfig);

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [formDirty, setFormDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authentication session expired. Please sign in again.');
      const res = await fetchAdminCategories(token);
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, [getFreshIdToken]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (formDirty) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [formDirty]);

  const startCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, displayOrder: String(categories.length + 1) });
    setFormDirty(false);
    setFeedback(null);
  };

  const startEdit = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      imageUrl: cat.imageUrl,
      parentCategoryId: cat.parentCategoryId ?? '',
      displayOrder: String(cat.displayOrder),
      isActive: cat.isActive,
      seoTitle: cat.seoTitle,
      seoDescription: cat.seoDescription,
    });
    setFormDirty(false);
    setFeedback(null);
  };

  const updateField = <K extends keyof CategoryFormState>(key: K, value: CategoryFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFormDirty(true);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFeedback(null);

    const candidate = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      parentCategoryId: form.parentCategoryId.trim() || null,
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
      seoTitle: form.seoTitle.trim(),
      seoDescription: form.seoDescription.trim(),
    };

    const parsed = categoryInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setFeedback({
        kind: 'error',
        message: parsed.error.issues[0]?.message ?? 'Please review the category fields.',
      });
      return;
    }

    setSaving(true);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authentication session expired. Please sign in again.');

      if (editingId) {
        const res = await updateAdminCategory(token, editingId, parsed.data);
        setCategories((prev) =>
          prev
            .map((c) => (c.id === editingId ? res.category : c))
            .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)),
        );
        setFeedback({
          kind: 'success',
          message: `Confirmed by server: category “${res.category.name}” updated in Firestore.`,
        });
      } else {
        const res = await createAdminCategory(token, parsed.data);
        setCategories((prev) =>
          [...prev, res.category].sort(
            (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
          ),
        );
        setEditingId(res.category.id);
        setFeedback({
          kind: 'success',
          message: `Confirmed by server: category “${res.category.name}” created in Firestore.`,
        });
      }
      setFormDirty(false);
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error ? err.message : 'Server rejected the category save operation.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: CategoryRecord) => {
    if (!canWrite) return;
    setTogglingId(cat.id);
    setFeedback(null);
    try {
      const token = await getFreshIdToken(false);
      if (!token) throw new Error('Authentication session expired. Please sign in again.');
      const res = await toggleAdminCategoryActive(token, cat.id, !cat.isActive);
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? res.category : c)));
      if (editingId === cat.id) {
        setForm((prev) => ({ ...prev, isActive: res.category.isActive }));
      }
      setFeedback({
        kind: 'success',
        message: `Confirmed by server: “${res.category.name}” is now ${res.category.isActive ? 'active' : 'inactive'}.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to toggle category activation status.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const imageUrlInvalid = form.imageUrl.trim().length > 0 && !isValidHttpsImageUrl(form.imageUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E2DDD3] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">/admin/catalogue/categories</p>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Category Management
          </h1>
          <p className="mt-1 text-sm text-[#5B6066]">
            Organize parent departments, nested subcategories, display ordering, SEO metadata, and
            public storefront activation.
          </p>
        </div>

        {canWrite && (
          <Button type="button" variant="primary" onClick={startCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Category
          </Button>
        )}
      </div>

      {!canWrite && (
        <div className="flex items-start gap-3 border border-[#B89563] bg-white p-4 text-xs text-[#172B3A]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <p>
            Read-only mode ({verifiedSession?.role}). Category creation and edits require an{' '}
            <span className="font-mono-tabular">admin</span> or{' '}
            <span className="font-mono-tabular">editor</span> Custom Claim.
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

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-[#8C2D2D] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-xs text-[#8C2D2D]">{error}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadCategories()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Categories Table */}
        <div className="overflow-x-auto border border-[#E2DDD3] bg-white lg:col-span-7">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[#5B6066]">
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Parent</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD3]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#5B6066]">
                    Loading categories from Firestore...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#5B6066]">
                    No categories exist in Firestore yet. Create a top-level category (such as
                    Fashion, Home &amp; Kitchen, Beauty, Lifestyle, or Electronics) using the form.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr
                    key={cat.id}
                    className={cn(
                      'hover:bg-[#FAF9F6]',
                      editingId === cat.id && 'bg-[#F6F4EF]',
                    )}
                  >
                    <td className="px-4 py-3 font-mono-tabular text-[#5B6066]">
                      {cat.displayOrder}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172B3A]">
                        {cat.parentCategoryId ? `↳ ${cat.name}` : cat.name}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#5B6066]">/{cat.slug}</p>
                    </td>
                    <td className="px-4 py-3 text-[#5B6066]">
                      {cat.parentCategoryId
                        ? categoryNameById.get(cat.parentCategoryId) ?? cat.parentCategoryId
                        : 'Top-level'}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular">
                      <span className={cat.isActive ? 'text-[#263D32]' : 'text-[#8C2D2D]'}>
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {cat.isActive && (
                          <Link
                            to={`/category/${cat.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[34px] items-center gap-1 border border-[#E2DDD3] px-2.5 text-[11px] font-medium text-[#172B3A] hover:border-[#172B3A]"
                          >
                            Preview
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="min-h-[34px] border border-[#E2DDD3] px-2.5 text-[11px] font-medium text-[#172B3A] hover:border-[#172B3A] cursor-pointer"
                        >
                          Edit
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            disabled={togglingId === cat.id}
                            onClick={() => void handleToggleActive(cat)}
                            className="min-h-[34px] border border-[#CCC4B6] px-2.5 text-[11px] font-medium text-[#172B3A] hover:bg-[#F6F4EF] disabled:opacity-50 cursor-pointer"
                          >
                            {cat.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Right: Create / Edit Category Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 border border-[#E2DDD3] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-3">
            <h2 className="font-display text-2xl font-medium text-[#172B3A]">
              {editingId ? 'Edit Category' : 'Create Category'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={startCreate}
                className="text-xs font-medium text-[#5B6066] hover:text-[#172B3A] cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div>
            <label htmlFor="cat-name" className="block text-xs font-medium text-[#172B3A]">
              Category Name *
            </label>
            <Input
              id="cat-name"
              required
              disabled={!canWrite}
              value={form.name}
              onChange={(e) => {
                const nextName = e.target.value;
                updateField('name', nextName);
                if (!editingId && !form.slug) {
                  setForm((prev) => ({ ...prev, name: nextName, slug: slugifyText(nextName) }));
                }
              }}
              placeholder="e.g. Fashion"
              className="mt-1.5"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="cat-slug" className="block text-xs font-medium text-[#172B3A]">
                URL Slug *
              </label>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => updateField('slug', slugifyText(form.name))}
                  className="text-[11px] text-[#9E7C4C] hover:underline cursor-pointer"
                >
                  Generate from name
                </button>
              )}
            </div>
            <Input
              id="cat-slug"
              required
              disabled={!canWrite}
              value={form.slug}
              onChange={(e) => updateField('slug', e.target.value.toLowerCase())}
              placeholder="e.g. fashion"
              className="mt-1.5 font-mono-tabular"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-parent" className="block text-xs font-medium text-[#172B3A]">
                Parent Category
              </label>
              <select
                id="cat-parent"
                disabled={!canWrite}
                value={form.parentCategoryId}
                onChange={(e) => updateField('parentCategoryId', e.target.value)}
                className="mt-1.5 h-11 w-full border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A]"
              >
                <option value="">None (Top-level)</option>
                {categories
                  .filter((c) => c.id !== editingId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label htmlFor="cat-order" className="block text-xs font-medium text-[#172B3A]">
                Display Order
              </label>
              <Input
                id="cat-order"
                type="number"
                min={0}
                max={10000}
                disabled={!canWrite}
                value={form.displayOrder}
                onChange={(e) => updateField('displayOrder', e.target.value)}
                className="mt-1.5 font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cat-description" className="block text-xs font-medium text-[#172B3A]">
              Description
            </label>
            <textarea
              id="cat-description"
              rows={3}
              disabled={!canWrite}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Concise editorial description for the category landing page..."
              className="mt-1.5 w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2.5 text-sm text-[#202326] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B3A]"
            />
          </div>

          <div>
            <label htmlFor="cat-image-url" className="block text-xs font-medium text-[#172B3A]">
              Editorial Image URL (HTTPS only, optional)
            </label>
            <Input
              id="cat-image-url"
              type="url"
              disabled={!canWrite}
              value={form.imageUrl}
              onChange={(e) => updateField('imageUrl', e.target.value)}
              placeholder="https://example.com/category-hero.jpg"
              className="mt-1.5"
            />
            {imageUrlInvalid && (
              <p className="mt-1 text-[11px] text-[#8C2D2D]">
                Enter a valid HTTPS image URL (non-HTTPS and data URIs are rejected).
              </p>
            )}
            {form.imageUrl.trim() && !imageUrlInvalid && (
              <div className="mt-3 w-48">
                <SafeCatalogueImage
                  src={form.imageUrl.trim()}
                  alt="Category image preview"
                  aspectClassName="aspect-[4/3]"
                />
              </div>
            )}
          </div>

          <div className="border-t border-[#E2DDD3] pt-4 space-y-3">
            <p className="text-xs font-semibold text-[#9E7C4C]">SEO Metadata</p>
            <div>
              <label htmlFor="cat-seo-title" className="block text-xs font-medium text-[#172B3A]">
                SEO Title (max 120)
              </label>
              <Input
                id="cat-seo-title"
                maxLength={120}
                disabled={!canWrite}
                value={form.seoTitle}
                onChange={(e) => updateField('seoTitle', e.target.value)}
                placeholder="Fashion · VEYORA"
                className="mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="cat-seo-desc" className="block text-xs font-medium text-[#172B3A]">
                SEO Description (max 200)
              </label>
              <textarea
                id="cat-seo-desc"
                rows={2}
                maxLength={200}
                disabled={!canWrite}
                value={form.seoDescription}
                onChange={(e) => updateField('seoDescription', e.target.value)}
                placeholder="Concise search summary for this category..."
                className="mt-1.5 w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2 text-xs text-[#202326]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-xs font-medium text-[#172B3A]">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={form.isActive}
              onChange={(e) => updateField('isActive', e.target.checked)}
              className="h-4 w-4 accent-[#172B3A]"
            />
            Active (visible in public storefront category navigation and discovery)
          </label>

          {canWrite && (
            <div className="pt-2">
              <Button type="submit" variant="primary" disabled={saving || imageUrlInvalid} className="w-full">
                {saving
                  ? 'Saving to Firestore...'
                  : editingId
                    ? 'Save Category Changes'
                    : 'Create Category in Firestore'}
              </Button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
