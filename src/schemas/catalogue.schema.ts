import { z } from 'zod';

export const PRODUCT_STATUSES = ['draft', 'published', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_AVAILABILITY_STATES = [
  'unspecified',
  'in_stock',
  'out_of_stock',
] as const;
export type ProductAvailability = (typeof PRODUCT_AVAILABILITY_STATES)[number];

export const SUPPORTED_CURRENCIES = ['INR'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const INITIAL_CATEGORY_STRUCTURE = [
  { name: 'Fashion', slug: 'fashion', displayOrder: 1 },
  { name: 'Home & Kitchen', slug: 'home-kitchen', displayOrder: 2 },
  { name: 'Beauty', slug: 'beauty', displayOrder: 3 },
  { name: 'Lifestyle', slug: 'lifestyle', displayOrder: 4 },
  { name: 'Electronics', slug: 'electronics', displayOrder: 5 },
] as const;

export const DOCUMENT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SKU_REGEX = /^[A-Z0-9][A-Z0-9_-]{1,63}$/;

export function isValidHttpsImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/\s/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('blob:')
  ) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function slugifyText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 120);
}

export function normalizeSku(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export const documentIdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .regex(DOCUMENT_ID_REGEX, 'Identifier may only contain letters, digits, hyphens, and underscores.');

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Slug is required.')
  .max(120, 'Slug must be 120 characters or fewer.')
  .regex(SLUG_REGEX, 'Slug must use lowercase letters, numbers, and single hyphens only.');

export const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'SKU must be at least 2 characters.')
  .max(64, 'SKU must be 64 characters or fewer.')
  .regex(
    SKU_REGEX,
    'SKU must start with an uppercase letter or number and contain only A-Z, 0-9, hyphens, or underscores.',
  );

export const safeHttpsImageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Image URL must be 500 characters or fewer.')
  .refine(isValidHttpsImageUrl, 'Image URL must be a valid HTTPS URL (no data URIs or unsafe schemes).');

export const optionalHttpsImageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Image URL must be 500 characters or fewer.')
  .refine(
    (val) => val === '' || isValidHttpsImageUrl(val),
    'Image URL must be empty or a valid HTTPS URL.',
  )
  .default('');

export const moneyValueSchema = z
  .number({ message: 'Price must be a valid number.' })
  .finite('Price must be a finite number.')
  .min(0, 'Price cannot be negative.')
  .max(10_000_000, 'Price exceeds maximum permitted amount.')
  .refine(
    (val) => Math.round(val * 100) === Number((val * 100).toFixed(0)),
    'Price can have at most two decimal places.',
  );

// =============================================================================
// Category Schemas
// =============================================================================

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(100),
  slug: slugSchema,
  description: z.string().trim().max(1000).default(''),
  imageUrl: optionalHttpsImageUrlSchema,
  parentCategoryId: z
    .union([documentIdSchema, z.null()])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  displayOrder: z
    .number({ message: 'Display order must be a number.' })
    .int('Display order must be a whole number.')
    .min(0)
    .max(10_000)
    .default(0),
  isActive: z.boolean().default(true),
  seoTitle: z.string().trim().max(120).default(''),
  seoDescription: z.string().trim().max(200).default(''),
});

export const categoryUpdateSchema = categoryInputSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  'Provide at least one category field to update.',
);

export const categoryRecordSchema = categoryInputSchema.extend({
  id: documentIdSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  updatedBy: documentIdSchema.optional(),
});

export const publicCategorySchema = z.object({
  id: documentIdSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  imageUrl: z.string(),
  parentCategoryId: z.string().nullable(),
  displayOrder: z.number().int(),
  isActive: z.literal(true),
  seoTitle: z.string(),
  seoDescription: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type CategoryRecord = z.infer<typeof categoryRecordSchema>;
export type PublicCategory = z.infer<typeof publicCategorySchema>;

export function toPublicCategory(record: CategoryRecord): PublicCategory {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    imageUrl: record.imageUrl,
    parentCategoryId: record.parentCategoryId,
    displayOrder: record.displayOrder,
    isActive: true,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// =============================================================================
// Product Schemas
// =============================================================================

export const productAttributeSchema = z.object({
  key: z.string().trim().min(1, 'Attribute name is required.').max(60),
  value: z.string().trim().min(1, 'Attribute value is required.').max(160),
});

export const productVariantSchema = z.object({
  id: documentIdSchema,
  label: z.string().trim().min(1, 'Variant label is required.').max(80),
  sku: skuSchema,
  optionName: z.string().trim().min(1, 'Variant option name is required.').max(40),
  optionValue: z.string().trim().min(1, 'Variant option value is required.').max(60),
  priceOverride: z.union([moneyValueSchema, z.null()]).optional().default(null),
  availability: z.enum(PRODUCT_AVAILABILITY_STATES).default('unspecified'),
});

const productBaseFieldsSchema = z.object({
  name: z.string().trim().min(2, 'Product name must be at least 2 characters.').max(160),
  slug: slugSchema,
  shortDescription: z
    .string()
    .trim()
    .min(10, 'Short description must be at least 10 characters.')
    .max(300),
  fullDescription: z
    .string()
    .trim()
    .min(20, 'Full description must be at least 20 characters.')
    .max(5000),
  categoryId: documentIdSchema,
  subcategoryId: z
    .union([documentIdSchema, z.null()])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  brand: z.string().trim().max(100).default(''),
  sku: skuSchema,
  imageUrls: z.array(safeHttpsImageUrlSchema).max(6, 'Up to 6 primary images are allowed.').default([]),
  galleryImageUrls: z
    .array(safeHttpsImageUrlSchema)
    .max(12, 'Up to 12 additional gallery images are allowed.')
    .default([]),
  sellingPrice: moneyValueSchema,
  compareAtPrice: z
    .union([moneyValueSchema, z.null()])
    .optional()
    .transform((val) => (val === undefined ? null : val)),
  currency: z.enum(SUPPORTED_CURRENCIES).default('INR'),
  status: z.enum(PRODUCT_STATUSES).default('draft'),
  availability: z.enum(PRODUCT_AVAILABILITY_STATES).default('unspecified'),
  attributes: z.array(productAttributeSchema).max(20, 'Up to 20 attributes are allowed.').default([]),
  variants: z.array(productVariantSchema).max(30, 'Up to 30 variants are allowed.').default([]),
  seoTitle: z.string().trim().max(120).default(''),
  seoDescription: z.string().trim().max(200).default(''),
});

function validateProductCrossFields(
  data: z.infer<typeof productBaseFieldsSchema>,
  ctx: z.RefinementCtx,
): void {
  if (data.compareAtPrice !== null && data.compareAtPrice <= data.sellingPrice) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['compareAtPrice'],
      message:
        'Compare-at price must be strictly greater than selling price so pricing is never misrepresented.',
    });
  }

  if (data.status === 'published' && data.imageUrls.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['imageUrls'],
      message: 'Published products require at least one valid HTTPS primary product image.',
    });
  }

  if (data.subcategoryId && data.subcategoryId === data.categoryId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['subcategoryId'],
      message: 'Subcategory must differ from the primary category.',
    });
  }

  const seenVariantSkus = new Set<string>();
  data.variants.forEach((variant, idx) => {
    const normalized = variant.sku.toUpperCase();
    if (seenVariantSkus.has(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['variants', idx, 'sku'],
        message: `Duplicate variant SKU "${variant.sku}" within product.`,
      });
    }
    seenVariantSkus.add(normalized);
  });
}

export const productInputSchema = productBaseFieldsSchema.superRefine(validateProductCrossFields);

export const productRecordSchema = productBaseFieldsSchema.extend({
  id: documentIdSchema,
  searchKeywords: z.array(z.string().max(64)).max(30).default([]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  publishedAt: z.string().nullable().default(null),
  updatedBy: documentIdSchema.optional(),
});

export const publicProductSchema = z.object({
  id: documentIdSchema,
  name: z.string(),
  slug: z.string(),
  shortDescription: z.string(),
  fullDescription: z.string(),
  categoryId: z.string(),
  subcategoryId: z.string().nullable(),
  brand: z.string(),
  sku: z.string(),
  imageUrls: z.array(z.string()),
  galleryImageUrls: z.array(z.string()),
  sellingPrice: z.number(),
  compareAtPrice: z.number().nullable(),
  currency: z.enum(SUPPORTED_CURRENCIES),
  status: z.literal('published'),
  availability: z.enum(PRODUCT_AVAILABILITY_STATES),
  attributes: z.array(productAttributeSchema),
  variants: z.array(productVariantSchema),
  seoTitle: z.string(),
  seoDescription: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
});

export type ProductAttribute = z.infer<typeof productAttributeSchema>;
export type ProductVariant = z.infer<typeof productVariantSchema>;
export type ProductInput = z.infer<typeof productInputSchema>;
export type ProductRecord = z.infer<typeof productRecordSchema>;
export type PublicProduct = z.infer<typeof publicProductSchema>;

/**
 * Strictly allowlists only public storefront fields.
 * Private admin metadata (`updatedBy`, `searchKeywords`, or any future supplier cost/notes)
 * can never leak through public API responses.
 */
export function toPublicProduct(record: ProductRecord): PublicProduct {
  const safeCompareAtPrice =
    typeof record.compareAtPrice === 'number' && record.compareAtPrice > record.sellingPrice
      ? record.compareAtPrice
      : null;

  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    shortDescription: record.shortDescription,
    fullDescription: record.fullDescription,
    categoryId: record.categoryId,
    subcategoryId: record.subcategoryId,
    brand: record.brand,
    sku: record.sku,
    imageUrls: record.imageUrls,
    galleryImageUrls: record.galleryImageUrls,
    sellingPrice: record.sellingPrice,
    compareAtPrice: safeCompareAtPrice,
    currency: record.currency,
    status: 'published',
    availability: record.availability,
    attributes: record.attributes,
    variants: record.variants,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    publishedAt: record.publishedAt,
  };
}

export function buildProductSearchKeywords(input: {
  name: string;
  slug: string;
  brand?: string;
  sku: string;
  categoryName?: string;
  subcategoryName?: string;
}): string[] {
  const rawTokens = [
    input.name,
    input.slug.replace(/-/g, ' '),
    input.brand ?? '',
    input.sku,
    input.categoryName ?? '',
    input.subcategoryName ?? '',
  ]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && token.length <= 64);

  return Array.from(new Set(rawTokens)).slice(0, 30);
}

// =============================================================================
// Public Query, Filtering, Sorting & Pagination Pure Helpers
// =============================================================================

export const PRODUCT_SORT_OPTIONS = [
  'newest',
  'price_asc',
  'price_desc',
  'name_asc',
  'name_desc',
] as const;
export type ProductSortOption = (typeof PRODUCT_SORT_OPTIONS)[number];

export interface PublicProductFilterParams {
  categoryId?: string;
  subcategoryId?: string;
  query?: string;
  attributeKey?: string;
  attributeValue?: string;
  sort?: ProductSortOption;
  categoryNamesById?: Record<string, string>;
}

export function filterAndSortPublicProducts(
  products: readonly PublicProduct[],
  params: PublicProductFilterParams,
): PublicProduct[] {
  const q = params.query?.trim().toLowerCase() ?? '';
  const attrKey = params.attributeKey?.trim().toLowerCase() ?? '';
  const attrVal = params.attributeValue?.trim().toLowerCase() ?? '';
  const categoryNamesById = params.categoryNamesById ?? {};

  const filtered = products.filter((product) => {
    if (product.status !== 'published') return false;

    if (params.categoryId) {
      const matchesPrimary = product.categoryId === params.categoryId;
      const matchesSub = product.subcategoryId === params.categoryId;
      if (!matchesPrimary && !matchesSub) return false;
    }

    if (params.subcategoryId && product.subcategoryId !== params.subcategoryId) {
      return false;
    }

    if (attrKey && attrVal) {
      const hasAttr = product.attributes.some(
        (attr) =>
          attr.key.toLowerCase() === attrKey && attr.value.toLowerCase() === attrVal,
      );
      if (!hasAttr) return false;
    }

    if (q) {
      const catName = (categoryNamesById[product.categoryId] ?? '').toLowerCase();
      const subName = product.subcategoryId
        ? (categoryNamesById[product.subcategoryId] ?? '').toLowerCase()
        : '';
      const haystack = [
        product.name,
        product.brand,
        product.sku,
        product.shortDescription,
        catName,
        subName,
        ...product.attributes.map((a) => `${a.key} ${a.value}`),
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  const sort = params.sort ?? 'newest';

  sorted.sort((a, b) => {
    switch (sort) {
      case 'price_asc':
        return a.sellingPrice - b.sellingPrice || a.name.localeCompare(b.name);
      case 'price_desc':
        return b.sellingPrice - a.sellingPrice || a.name.localeCompare(b.name);
      case 'name_asc':
        return a.name.localeCompare(b.name);
      case 'name_desc':
        return b.name.localeCompare(a.name);
      case 'newest':
      default: {
        const timeA = Date.parse(a.publishedAt ?? a.updatedAt) || 0;
        const timeB = Date.parse(b.publishedAt ?? b.updatedAt) || 0;
        return timeB - timeA || a.name.localeCompare(b.name);
      }
    }
  });

  return sorted;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export function paginateItems<T>(
  items: readonly T[],
  rawPage = 1,
  rawPageSize = 12,
  maxPageSize = 48,
): PaginatedResult<T> {
  const pageSize = Math.max(1, Math.min(maxPageSize, Math.floor(Number(rawPageSize) || 12)));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.max(1, Math.min(totalPages, Math.floor(Number(rawPage) || 1)));
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

export function extractAvailableAttributeFacets(
  products: readonly PublicProduct[],
): Array<{ key: string; values: string[] }> {
  const map = new Map<string, Set<string>>();
  for (const product of products) {
    for (const attr of product.attributes) {
      const existing = map.get(attr.key) ?? new Set<string>();
      existing.add(attr.value);
      map.set(attr.key, existing);
    }
  }
  return Array.from(map.entries())
    .map(([key, values]) => ({
      key,
      values: Array.from(values).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}
