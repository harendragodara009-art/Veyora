import crypto from 'node:crypto';
import {
  buildProductSearchKeywords,
  categoryInputSchema,
  categoryUpdateSchema,
  extractAvailableAttributeFacets,
  filterAndSortPublicProducts,
  paginateItems,
  productInputSchema,
  PRODUCT_SORT_OPTIONS,
  PRODUCT_STATUSES,
  toPublicCategory,
  toPublicProduct,
  type CategoryRecord,
  type ProductRecord,
  type ProductSortOption,
  type ProductStatus,
  type PublicCategory,
  type PublicProduct,
} from '../../src/schemas/catalogue.schema.ts';
import type { AdminWriteActor, CatalogueRepository } from './catalogueRepository.ts';

export class CatalogueServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'CatalogueServiceError';
    this.status = status;
    this.code = code;
  }
}

function generateCatalogueDocId(prefix: string, slug: string): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'item';
  const suffix = crypto.randomBytes(4).toString('hex');
  return `${prefix}_${safeSlug}_${suffix}`.slice(0, 128);
}

function sortCategories(categories: CategoryRecord[]): CategoryRecord[] {
  return [...categories].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
  );
}

function hasParentCycle(
  categoryId: string,
  candidateParentId: string | null,
  allCategories: CategoryRecord[],
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === categoryId) return true;
  const byId = new Map(allCategories.map((c) => [c.id, c]));
  const visited = new Set<string>([categoryId]);
  let current: string | null = candidateParentId;
  while (current) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = byId.get(current)?.parentCategoryId ?? null;
  }
  return false;
}

export class CatalogueService {
  private readonly repo: CatalogueRepository;

  constructor(repo: CatalogueRepository) {
    this.repo = repo;
  }

  // ===========================================================================
  // Public Storefront Queries (Strict Active Categories + Published Products)
  // ===========================================================================

  async listPublicCategories(): Promise<{ categories: PublicCategory[] }> {
    const active = sortCategories(await this.repo.listActiveCategories(200));
    return {
      categories: active.map(toPublicCategory),
    };
  }

  async getPublicCategoryBySlug(slug: string): Promise<{
    category: PublicCategory;
    parentCategory: PublicCategory | null;
    subcategories: PublicCategory[];
  } | null> {
    const normalizedSlug = slug.trim().toLowerCase();
    const active = sortCategories(await this.repo.listActiveCategories(200));
    const found = active.find((c) => c.slug === normalizedSlug);
    if (!found) return null;

    const parent = found.parentCategoryId
      ? active.find((c) => c.id === found.parentCategoryId) ?? null
      : null;
    const subcategories = active.filter((c) => c.parentCategoryId === found.id);

    return {
      category: toPublicCategory(found),
      parentCategory: parent ? toPublicCategory(parent) : null,
      subcategories: subcategories.map(toPublicCategory),
    };
  }

  async listPublicProducts(query: {
    category?: string;
    subcategory?: string;
    q?: string;
    attrKey?: string;
    attrValue?: string;
    sort?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    products: PublicProduct[];
    pagination: ReturnType<typeof paginateItems>['pagination'];
    availableFacets: Array<{ key: string; values: string[] }>;
    categories: PublicCategory[];
  }> {
    const [activeCategoriesRaw, publishedProductsRaw] = await Promise.all([
      this.repo.listActiveCategories(200),
      this.repo.listPublishedProducts(200),
    ]);

    const activeCategories = sortCategories(activeCategoriesRaw).map(toPublicCategory);
    const activeCategoryIds = new Set(activeCategories.map((c) => c.id));
    const categoryBySlug = new Map(activeCategories.map((c) => [c.slug, c]));
    const categoryNamesById: Record<string, string> = {};
    for (const c of activeCategories) {
      categoryNamesById[c.id] = c.name;
    }

    // Only expose published products whose primary category is active
    const publicProducts = publishedProductsRaw
      .filter((p) => p.status === 'published' && activeCategoryIds.has(p.categoryId))
      .map(toPublicProduct);

    let resolvedCategoryId: string | undefined;
    let resolvedSubcategoryId: string | undefined;

    if (query.category) {
      const catTerm = query.category.trim();
      const matchedCat =
        categoryBySlug.get(catTerm.toLowerCase()) ??
        activeCategories.find((c) => c.id === catTerm);
      if (!matchedCat) {
        return {
          products: [],
          pagination: paginateItems([], query.page, query.pageSize).pagination,
          availableFacets: [],
          categories: activeCategories,
        };
      }
      resolvedCategoryId = matchedCat.id;
    }

    if (query.subcategory) {
      const subTerm = query.subcategory.trim();
      const matchedSub =
        categoryBySlug.get(subTerm.toLowerCase()) ??
        activeCategories.find((c) => c.id === subTerm);
      if (!matchedSub) {
        return {
          products: [],
          pagination: paginateItems([], query.page, query.pageSize).pagination,
          availableFacets: [],
          categories: activeCategories,
        };
      }
      resolvedSubcategoryId = matchedSub.id;
    }

    const sortOption: ProductSortOption = PRODUCT_SORT_OPTIONS.includes(
      query.sort as ProductSortOption,
    )
      ? (query.sort as ProductSortOption)
      : 'newest';

    // Extract facets before attribute filter so shoppers can switch attribute values cleanly
    const baseFiltered = filterAndSortPublicProducts(publicProducts, {
      categoryId: resolvedCategoryId,
      subcategoryId: resolvedSubcategoryId,
      query: query.q,
      sort: sortOption,
      categoryNamesById,
    });

    const availableFacets = extractAvailableAttributeFacets(baseFiltered);

    const finalFiltered =
      query.attrKey && query.attrValue
        ? filterAndSortPublicProducts(baseFiltered, {
            attributeKey: query.attrKey,
            attributeValue: query.attrValue,
            sort: sortOption,
            categoryNamesById,
          })
        : baseFiltered;

    const paginated = paginateItems(finalFiltered, query.page, query.pageSize, 48);

    return {
      products: paginated.items,
      pagination: paginated.pagination,
      availableFacets,
      categories: activeCategories,
    };
  }

  async getPublicProductBySlug(slug: string): Promise<{
    product: PublicProduct;
    category: PublicCategory | null;
    subcategory: PublicCategory | null;
    relatedProducts: PublicProduct[];
  } | null> {
    const normalizedSlug = slug.trim().toLowerCase();
    const [activeCategoriesRaw, publishedProductsRaw] = await Promise.all([
      this.repo.listActiveCategories(200),
      this.repo.listPublishedProducts(200),
    ]);

    const found = publishedProductsRaw.find(
      (p) => p.status === 'published' && p.slug === normalizedSlug,
    );
    if (!found) return null;

    const activeCategories = activeCategoriesRaw.map(toPublicCategory);
    const category = activeCategories.find((c) => c.id === found.categoryId) ?? null;
    // If primary category is inactive, do not expose product publicly
    if (!category) {
      return null;
    }

    const subcategory = found.subcategoryId
      ? activeCategories.find((c) => c.id === found.subcategoryId) ?? null
      : null;

    const relatedProducts = publishedProductsRaw
      .filter(
        (p) =>
          p.status === 'published' &&
          p.id !== found.id &&
          (p.categoryId === found.categoryId ||
            (found.subcategoryId !== null && p.subcategoryId === found.subcategoryId)),
      )
      .slice(0, 4)
      .map(toPublicProduct);

    return {
      product: toPublicProduct(found),
      category,
      subcategory,
      relatedProducts,
    };
  }

  // ===========================================================================
  // Admin Category Management
  // ===========================================================================

  async listAdminCategories(authToken: string): Promise<{ categories: CategoryRecord[] }> {
    const all = sortCategories(await this.repo.listAllCategories(authToken, 200));
    return { categories: all };
  }

  async createAdminCategory(
    rawInput: unknown,
    actor: AdminWriteActor,
  ): Promise<CategoryRecord> {
    const parsed = categoryInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-category',
        parsed.error.issues[0]?.message ?? 'Invalid category payload.',
      );
    }

    const existing = await this.repo.listAllCategories(actor.idToken, 200);
    if (existing.some((c) => c.slug === parsed.data.slug)) {
      throw new CatalogueServiceError(
        409,
        'catalogue/duplicate-slug',
        `A category with slug "${parsed.data.slug}" already exists.`,
      );
    }

    if (
      parsed.data.parentCategoryId &&
      !existing.some((c) => c.id === parsed.data.parentCategoryId)
    ) {
      throw new CatalogueServiceError(
        400,
        'catalogue/parent-not-found',
        'Selected parent category does not exist.',
      );
    }

    const id = generateCatalogueDocId('cat', parsed.data.slug);
    return this.repo.createCategory(
      {
        id,
        ...parsed.data,
        updatedBy: actor.uid,
      },
      actor,
    );
  }

  async updateAdminCategory(
    id: string,
    rawInput: unknown,
    actor: AdminWriteActor,
  ): Promise<CategoryRecord> {
    const parsed = categoryUpdateSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-category',
        parsed.error.issues[0]?.message ?? 'Invalid category update payload.',
      );
    }

    const allCategories = await this.repo.listAllCategories(actor.idToken, 200);
    const current = allCategories.find((c) => c.id === id);
    if (!current) {
      throw new CatalogueServiceError(404, 'catalogue/category-not-found', 'Category not found.');
    }

    const mergedCandidate = {
      name: parsed.data.name ?? current.name,
      slug: parsed.data.slug ?? current.slug,
      description: parsed.data.description ?? current.description,
      imageUrl: parsed.data.imageUrl ?? current.imageUrl,
      parentCategoryId:
        parsed.data.parentCategoryId !== undefined
          ? parsed.data.parentCategoryId
          : current.parentCategoryId,
      displayOrder: parsed.data.displayOrder ?? current.displayOrder,
      isActive: parsed.data.isActive ?? current.isActive,
      seoTitle: parsed.data.seoTitle ?? current.seoTitle,
      seoDescription: parsed.data.seoDescription ?? current.seoDescription,
    };

    const validated = categoryInputSchema.safeParse(mergedCandidate);
    if (!validated.success) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-category',
        validated.error.issues[0]?.message ?? 'Updated category fails validation.',
      );
    }

    if (allCategories.some((c) => c.id !== id && c.slug === validated.data.slug)) {
      throw new CatalogueServiceError(
        409,
        'catalogue/duplicate-slug',
        `Another category already uses slug "${validated.data.slug}".`,
      );
    }

    if (validated.data.parentCategoryId) {
      if (!allCategories.some((c) => c.id === validated.data.parentCategoryId)) {
        throw new CatalogueServiceError(
          400,
          'catalogue/parent-not-found',
          'Selected parent category does not exist.',
        );
      }
      if (hasParentCycle(id, validated.data.parentCategoryId, allCategories)) {
        throw new CatalogueServiceError(
          400,
          'catalogue/invalid-hierarchy',
          'A category cannot be assigned to itself or one of its descendants.',
        );
      }
    }

    return this.repo.updateCategory(
      {
        ...current,
        ...validated.data,
        updatedBy: actor.uid,
      },
      actor,
      'catalogue.category.update',
    );
  }

  async setAdminCategoryActive(
    id: string,
    isActive: boolean,
    actor: AdminWriteActor,
  ): Promise<CategoryRecord> {
    const current = await this.repo.getCategoryById(id, actor.idToken);
    if (!current) {
      throw new CatalogueServiceError(404, 'catalogue/category-not-found', 'Category not found.');
    }

    return this.repo.updateCategory(
      {
        ...current,
        isActive,
        updatedBy: actor.uid,
      },
      actor,
      isActive ? 'catalogue.category.activate' : 'catalogue.category.deactivate',
    );
  }

  // ===========================================================================
  // Admin Product Management
  // ===========================================================================

  async listAdminProducts(
    authToken: string,
    filters: {
      q?: string;
      status?: string;
      categoryId?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<{
    products: ProductRecord[];
    pagination: ReturnType<typeof paginateItems>['pagination'];
  }> {
    const all = await this.repo.listAllProducts(authToken, 200);
    const q = filters.q?.trim().toLowerCase() ?? '';
    const statusFilter =
      filters.status && PRODUCT_STATUSES.includes(filters.status as ProductStatus)
        ? (filters.status as ProductStatus)
        : null;

    const filtered = all
      .filter((product) => {
        if (statusFilter && product.status !== statusFilter) return false;
        if (
          filters.categoryId &&
          product.categoryId !== filters.categoryId &&
          product.subcategoryId !== filters.categoryId
        ) {
          return false;
        }
        if (q) {
          const hay = `${product.name} ${product.slug} ${product.sku} ${product.brand}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));

    const paginated = paginateItems(filtered, filters.page, filters.pageSize ?? 20, 50);
    return {
      products: paginated.items,
      pagination: paginated.pagination,
    };
  }

  async getAdminProductById(id: string, authToken: string): Promise<ProductRecord | null> {
    return this.repo.getProductById(id, authToken);
  }

  async createAdminProduct(
    rawInput: unknown,
    actor: AdminWriteActor,
  ): Promise<ProductRecord> {
    const parsed = productInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-product',
        parsed.error.issues[0]?.message ?? 'Invalid product payload.',
      );
    }

    const [allCategories, allProducts] = await Promise.all([
      this.repo.listAllCategories(actor.idToken, 200),
      this.repo.listAllProducts(actor.idToken, 200),
    ]);

    const primaryCat = allCategories.find((c) => c.id === parsed.data.categoryId);
    if (!primaryCat) {
      throw new CatalogueServiceError(
        400,
        'catalogue/category-not-found',
        'Selected primary category does not exist.',
      );
    }

    let subCat: CategoryRecord | undefined;
    if (parsed.data.subcategoryId) {
      subCat = allCategories.find((c) => c.id === parsed.data.subcategoryId);
      if (!subCat) {
        throw new CatalogueServiceError(
          400,
          'catalogue/subcategory-not-found',
          'Selected subcategory does not exist.',
        );
      }
    }

    if (allProducts.some((p) => p.slug === parsed.data.slug)) {
      throw new CatalogueServiceError(
        409,
        'catalogue/duplicate-slug',
        `A product with slug "${parsed.data.slug}" already exists.`,
      );
    }

    if (allProducts.some((p) => p.sku.toUpperCase() === parsed.data.sku.toUpperCase())) {
      throw new CatalogueServiceError(
        409,
        'catalogue/duplicate-sku',
        `A product with SKU "${parsed.data.sku}" already exists.`,
      );
    }

    const id = generateCatalogueDocId('prod', parsed.data.slug);
    const searchKeywords = buildProductSearchKeywords({
      name: parsed.data.name,
      slug: parsed.data.slug,
      brand: parsed.data.brand,
      sku: parsed.data.sku,
      categoryName: primaryCat.name,
      subcategoryName: subCat?.name,
    });

    return this.repo.createProduct(
      {
        id,
        ...parsed.data,
        searchKeywords,
        updatedBy: actor.uid,
      },
      actor,
    );
  }

  async updateAdminProduct(
    id: string,
    rawInput: unknown,
    actor: AdminWriteActor,
  ): Promise<ProductRecord> {
    const [allCategories, allProducts] = await Promise.all([
      this.repo.listAllCategories(actor.idToken, 200),
      this.repo.listAllProducts(actor.idToken, 200),
    ]);

    const current = allProducts.find((p) => p.id === id);
    if (!current) {
      throw new CatalogueServiceError(404, 'catalogue/product-not-found', 'Product not found.');
    }

    const patchObj =
      rawInput && typeof rawInput === 'object' ? (rawInput as Record<string, unknown>) : {};

    const mergedCandidate = {
      name: patchObj.name ?? current.name,
      slug: patchObj.slug ?? current.slug,
      shortDescription: patchObj.shortDescription ?? current.shortDescription,
      fullDescription: patchObj.fullDescription ?? current.fullDescription,
      categoryId: patchObj.categoryId ?? current.categoryId,
      subcategoryId:
        'subcategoryId' in patchObj ? patchObj.subcategoryId : current.subcategoryId,
      brand: patchObj.brand ?? current.brand,
      sku: patchObj.sku ?? current.sku,
      imageUrls: patchObj.imageUrls ?? current.imageUrls,
      galleryImageUrls: patchObj.galleryImageUrls ?? current.galleryImageUrls,
      sellingPrice: patchObj.sellingPrice ?? current.sellingPrice,
      compareAtPrice:
        'compareAtPrice' in patchObj ? patchObj.compareAtPrice : current.compareAtPrice,
      currency: patchObj.currency ?? current.currency,
      status: patchObj.status ?? current.status,
      availability: patchObj.availability ?? current.availability,
      attributes: patchObj.attributes ?? current.attributes,
      variants: patchObj.variants ?? current.variants,
      seoTitle: patchObj.seoTitle ?? current.seoTitle,
      seoDescription: patchObj.seoDescription ?? current.seoDescription,
    };

    const parsed = productInputSchema.safeParse(mergedCandidate);
    if (!parsed.success) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-product',
        parsed.error.issues[0]?.message ?? 'Updated product failed validation.',
      );
    }

    const primaryCat = allCategories.find((c) => c.id === parsed.data.categoryId);
    if (!primaryCat) {
      throw new CatalogueServiceError(
        400,
        'catalogue/category-not-found',
        'Selected primary category does not exist.',
      );
    }

    let subCat: CategoryRecord | undefined;
    if (parsed.data.subcategoryId) {
      subCat = allCategories.find((c) => c.id === parsed.data.subcategoryId);
      if (!subCat) {
        throw new CatalogueServiceError(
          400,
          'catalogue/subcategory-not-found',
          'Selected subcategory does not exist.',
        );
      }
    }

    if (allProducts.some((p) => p.id !== id && p.slug === parsed.data.slug)) {
      throw new CatalogueServiceError(
        409,
        'catalogue/duplicate-slug',
        `Another product already uses slug "${parsed.data.slug}".`,
      );
    }

    if (
      allProducts.some(
        (p) => p.id !== id && p.sku.toUpperCase() === parsed.data.sku.toUpperCase(),
      )
    ) {
      throw new CatalogueServiceError(
        409,
        'catalogue/duplicate-sku',
        `Another product already uses SKU "${parsed.data.sku}".`,
      );
    }

    const transitioningToPublished =
      parsed.data.status === 'published' && current.publishedAt === null;
    const nextPublishedAt =
      parsed.data.status === 'published' ? current.publishedAt : null;

    const searchKeywords = buildProductSearchKeywords({
      name: parsed.data.name,
      slug: parsed.data.slug,
      brand: parsed.data.brand,
      sku: parsed.data.sku,
      categoryName: primaryCat.name,
      subcategoryName: subCat?.name,
    });

    return this.repo.updateProduct(
      {
        ...current,
        ...parsed.data,
        searchKeywords,
        publishedAt: nextPublishedAt,
        updatedBy: actor.uid,
      },
      actor,
      'catalogue.product.update',
      transitioningToPublished,
    );
  }

  async setAdminProductStatus(
    id: string,
    status: ProductStatus,
    actor: AdminWriteActor,
  ): Promise<ProductRecord> {
    if (!PRODUCT_STATUSES.includes(status)) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-status',
        'Status must be draft, published, or archived.',
      );
    }

    const current = await this.repo.getProductById(id, actor.idToken);
    if (!current) {
      throw new CatalogueServiceError(404, 'catalogue/product-not-found', 'Product not found.');
    }

    const validated = productInputSchema.safeParse({
      ...current,
      status,
    });
    if (!validated.success) {
      throw new CatalogueServiceError(
        400,
        'catalogue/invalid-status-transition',
        validated.error.issues[0]?.message ?? 'Product cannot transition to this status.',
      );
    }

    const setPublishedAtServerTime = status === 'published' && current.publishedAt === null;
    const nextPublishedAt = status === 'published' ? current.publishedAt : null;

    const actionMap: Record<ProductStatus, string> = {
      published: 'catalogue.product.publish',
      draft: 'catalogue.product.unpublish',
      archived: 'catalogue.product.archive',
    };

    return this.repo.updateProduct(
      {
        ...current,
        status,
        publishedAt: nextPublishedAt,
        updatedBy: actor.uid,
      },
      actor,
      actionMap[status],
      setPublishedAtServerTime,
    );
  }
}
