import type {
  CategoryInput,
  CategoryRecord,
  CategoryUpdateInput,
  PaginatedResult,
  ProductInput,
  ProductRecord,
  ProductSortOption,
  ProductStatus,
  PublicCategory,
  PublicProduct,
} from '../schemas/catalogue.schema';

export class CatalogueApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'CatalogueApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new CatalogueApiError(
      res.status,
      typeof data.code === 'string' ? data.code : `HTTP_${res.status}`,
      typeof data.error === 'string'
        ? data.error
        : `Catalogue request failed with HTTP ${res.status}.`,
    );
  }
  return data as T;
}

// =============================================================================
// Public Storefront Catalogue API
// =============================================================================

export async function fetchPublicCategories(): Promise<{ categories: PublicCategory[] }> {
  const res = await fetch('/api/catalogue/categories');
  return parseJsonResponse<{ categories: PublicCategory[] }>(res);
}

export interface PublicCategoryDetailResponse {
  category: PublicCategory;
  parentCategory: PublicCategory | null;
  subcategories: PublicCategory[];
}

export async function fetchPublicCategoryBySlug(
  slug: string,
): Promise<PublicCategoryDetailResponse | null> {
  const res = await fetch(`/api/catalogue/categories/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  return parseJsonResponse<PublicCategoryDetailResponse>(res);
}

export interface PublicProductsResponse {
  products: PublicProduct[];
  pagination: PaginatedResult<PublicProduct>['pagination'];
  availableFacets: Array<{ key: string; values: string[] }>;
  categories: PublicCategory[];
}

export async function fetchPublicProducts(params: {
  category?: string;
  subcategory?: string;
  q?: string;
  attrKey?: string;
  attrValue?: string;
  sort?: ProductSortOption;
  page?: number;
  pageSize?: number;
}): Promise<PublicProductsResponse> {
  const sp = new URLSearchParams();
  if (params.category) sp.set('category', params.category);
  if (params.subcategory) sp.set('subcategory', params.subcategory);
  if (params.q && params.q.trim()) sp.set('q', params.q.trim());
  if (params.attrKey && params.attrValue) {
    sp.set('attrKey', params.attrKey);
    sp.set('attrValue', params.attrValue);
  }
  if (params.sort) sp.set('sort', params.sort);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));

  const qs = sp.toString();
  const res = await fetch(`/api/catalogue/products${qs ? `?${qs}` : ''}`);
  return parseJsonResponse<PublicProductsResponse>(res);
}

export interface PublicProductDetailResponse {
  product: PublicProduct;
  category: PublicCategory | null;
  subcategory: PublicCategory | null;
  relatedProducts: PublicProduct[];
}

export async function fetchPublicProductBySlug(
  slug: string,
): Promise<PublicProductDetailResponse | null> {
  const res = await fetch(`/api/catalogue/products/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  return parseJsonResponse<PublicProductDetailResponse>(res);
}

// =============================================================================
// Admin Catalogue API (Requires Verified Firebase ID Bearer Token)
// =============================================================================

function authHeaders(idToken: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function fetchAdminCategories(
  idToken: string,
): Promise<{ categories: CategoryRecord[] }> {
  const res = await fetch('/api/admin/catalogue/categories', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJsonResponse<{ categories: CategoryRecord[] }>(res);
}

export async function createAdminCategory(
  idToken: string,
  payload: CategoryInput,
): Promise<{ category: CategoryRecord }> {
  const res = await fetch('/api/admin/catalogue/categories', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ category: CategoryRecord }>(res);
}

export async function updateAdminCategory(
  idToken: string,
  id: string,
  payload: CategoryUpdateInput,
): Promise<{ category: CategoryRecord }> {
  const res = await fetch(`/api/admin/catalogue/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ category: CategoryRecord }>(res);
}

export async function toggleAdminCategoryActive(
  idToken: string,
  id: string,
  isActive: boolean,
): Promise<{ category: CategoryRecord }> {
  const res = await fetch(`/api/admin/catalogue/categories/${encodeURIComponent(id)}/active`, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify({ isActive }),
  });
  return parseJsonResponse<{ category: CategoryRecord }>(res);
}

export async function fetchAdminProducts(
  idToken: string,
  params: {
    q?: string;
    status?: ProductStatus | '';
    categoryId?: string;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<{
  products: ProductRecord[];
  pagination: PaginatedResult<ProductRecord>['pagination'];
}> {
  const sp = new URLSearchParams();
  if (params.q && params.q.trim()) sp.set('q', params.q.trim());
  if (params.status) sp.set('status', params.status);
  if (params.categoryId) sp.set('categoryId', params.categoryId);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  const qs = sp.toString();

  const res = await fetch(`/api/admin/catalogue/products${qs ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJsonResponse<{
    products: ProductRecord[];
    pagination: PaginatedResult<ProductRecord>['pagination'];
  }>(res);
}

export async function fetchAdminProductById(
  idToken: string,
  id: string,
): Promise<{ product: ProductRecord }> {
  const res = await fetch(`/api/admin/catalogue/products/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJsonResponse<{ product: ProductRecord }>(res);
}

export async function createAdminProduct(
  idToken: string,
  payload: ProductInput,
): Promise<{ product: ProductRecord }> {
  const res = await fetch('/api/admin/catalogue/products', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ product: ProductRecord }>(res);
}

export async function updateAdminProduct(
  idToken: string,
  id: string,
  payload: Partial<ProductInput>,
): Promise<{ product: ProductRecord }> {
  const res = await fetch(`/api/admin/catalogue/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ product: ProductRecord }>(res);
}

export async function setAdminProductStatus(
  idToken: string,
  id: string,
  status: ProductStatus,
): Promise<{ product: ProductRecord }> {
  const res = await fetch(`/api/admin/catalogue/products/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify({ status }),
  });
  return parseJsonResponse<{ product: ProductRecord }>(res);
}
