import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductSearchKeywords,
  categoryInputSchema,
  extractAvailableAttributeFacets,
  filterAndSortPublicProducts,
  isValidHttpsImageUrl,
  normalizeSku,
  paginateItems,
  productInputSchema,
  slugifyText,
  toPublicCategory,
  toPublicProduct,
  type CategoryRecord,
  type ProductRecord,
  type PublicProduct,
} from './catalogue.schema.ts';

function makeValidProductInput(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Handloom Mulmul Overshirt',
    slug: 'handloom-mulmul-overshirt',
    shortDescription: 'Breathable handloom cotton overshirt woven in Bengaluru.',
    fullDescription:
      'Tailored in relaxed proportions from unbleached Indian handloom cotton mulmul with mother-of-pearl buttons and French seams.',
    categoryId: 'cat-fashion',
    subcategoryId: 'cat-fashion-men',
    brand: 'VEYORA Studio',
    sku: 'VEY-FSH-001',
    imageUrls: ['https://images.example.com/veyora/overshirt-front.jpg'],
    galleryImageUrls: ['https://images.example.com/veyora/overshirt-detail.jpg'],
    sellingPrice: 4490,
    compareAtPrice: 5490,
    currency: 'INR',
    status: 'published',
    availability: 'in_stock',
    attributes: [
      { key: 'Material', value: 'Handloom Cotton' },
      { key: 'Color', value: 'Warm Ivory' },
    ],
    variants: [
      {
        id: 'var-s',
        label: 'Small',
        sku: 'VEY-FSH-001-S',
        optionName: 'Size',
        optionValue: 'S',
        priceOverride: null,
        availability: 'in_stock',
      },
      {
        id: 'var-m',
        label: 'Medium',
        sku: 'VEY-FSH-001-M',
        optionName: 'Size',
        optionValue: 'M',
        priceOverride: null,
        availability: 'in_stock',
      },
    ],
    seoTitle: 'Handloom Mulmul Overshirt · VEYORA',
    seoDescription: 'Relaxed handloom cotton overshirt curated for everyday Indian living.',
    ...overrides,
  };
}

test('isValidHttpsImageUrl allows clean HTTPS URLs and blocks unsafe schemes', () => {
  assert.equal(isValidHttpsImageUrl('https://cdn.veyora.in/products/shirt.webp'), true);
  assert.equal(isValidHttpsImageUrl('http://cdn.veyora.in/products/shirt.webp'), false);
  assert.equal(isValidHttpsImageUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpsImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isValidHttpsImageUrl('blob:https://veyora.in/1234'), false);
  assert.equal(isValidHttpsImageUrl('https://user:pass@cdn.veyora.in/x.jpg'), false);
  assert.equal(isValidHttpsImageUrl('https://localhost/image.jpg'), false);
  assert.equal(isValidHttpsImageUrl(''), false);
});

test('slugifyText and normalizeSku format inputs deterministically', () => {
  assert.equal(slugifyText('  Home & Kitchen — Brassware! '), 'home-and-kitchen-brassware');
  assert.equal(normalizeSku(' vey / fsh 0042 '), 'VEY-FSH-0042');
});

test('categoryInputSchema accepts valid category and rejects invalid slugs or non-HTTPS images', () => {
  const valid = categoryInputSchema.safeParse({
    name: 'Home & Kitchen',
    slug: 'home-kitchen',
    description: 'Stoneware and dining objects.',
    imageUrl: 'https://cdn.example.com/home.jpg',
    parentCategoryId: null,
    displayOrder: 2,
    isActive: true,
    seoTitle: 'Home & Kitchen',
    seoDescription: 'Curated stoneware and kitchen textiles.',
  });
  assert.equal(valid.success, true);

  const badSlug = categoryInputSchema.safeParse({
    name: 'Home',
    slug: 'Home_Kitchen!',
  });
  assert.equal(badSlug.success, false);

  const badImage = categoryInputSchema.safeParse({
    name: 'Home',
    slug: 'home',
    imageUrl: 'javascript:alert(1)',
  });
  assert.equal(badImage.success, false);
});

test('productInputSchema validates pricing, published image requirement, subcategory, and unique variant SKUs', () => {
  assert.equal(productInputSchema.safeParse(makeValidProductInput()).success, true);

  // Negative sellingPrice rejected
  assert.equal(
    productInputSchema.safeParse(makeValidProductInput({ sellingPrice: -10 })).success,
    false,
  );

  // compareAtPrice <= sellingPrice rejected
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({ sellingPrice: 4000, compareAtPrice: 4000 }),
    ).success,
    false,
  );
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({ sellingPrice: 4000, compareAtPrice: 3500 }),
    ).success,
    false,
  );

  // Published product without primary image rejected
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({ status: 'published', imageUrls: [] }),
    ).success,
    false,
  );

  // Draft product without primary image allowed
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({ status: 'draft', imageUrls: [] }),
    ).success,
    true,
  );

  // Subcategory equal to category rejected
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({ categoryId: 'cat-fashion', subcategoryId: 'cat-fashion' }),
    ).success,
    false,
  );

  // Duplicate variant SKU rejected
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({
        variants: [
          {
            id: 'var-1',
            label: 'S',
            sku: 'DUP-SKU-1',
            optionName: 'Size',
            optionValue: 'S',
            priceOverride: null,
            availability: 'in_stock',
          },
          {
            id: 'var-2',
            label: 'M',
            sku: 'dup-sku-1',
            optionName: 'Size',
            optionValue: 'M',
            priceOverride: null,
            availability: 'in_stock',
          },
        ],
      }),
    ).success,
    false,
  );

  // Unsafe image URL rejected
  assert.equal(
    productInputSchema.safeParse(
      makeValidProductInput({ imageUrls: ['http://insecure.example.com/a.jpg'] }),
    ).success,
    false,
  );
});

test('toPublicCategory and toPublicProduct strip internal/private fields', () => {
  const categoryRecord: CategoryRecord = {
    id: 'cat-fashion',
    name: 'Fashion',
    slug: 'fashion',
    description: 'Everyday tailoring.',
    imageUrl: '',
    parentCategoryId: null,
    displayOrder: 1,
    isActive: true,
    seoTitle: '',
    seoDescription: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    updatedBy: 'admin-uid-secret',
  };
  const publicCategory = toPublicCategory(categoryRecord);
  assert.equal('updatedBy' in publicCategory, false);

  const parsedProduct = productInputSchema.parse(makeValidProductInput());
  const productRecord: ProductRecord = {
    ...parsedProduct,
    id: 'prod-1',
    searchKeywords: ['handloom', 'overshirt'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    publishedAt: '2026-01-02T00:00:00.000Z',
    updatedBy: 'admin-uid-secret',
  };
  const publicProduct = toPublicProduct(productRecord);
  assert.equal('updatedBy' in publicProduct, false);
  assert.equal('searchKeywords' in publicProduct, false);
  assert.equal(publicProduct.compareAtPrice, 5490);
});

test('filterAndSortPublicProducts, extractAvailableAttributeFacets, buildProductSearchKeywords, and paginateItems work deterministically', () => {
  const baseA = toPublicProduct({
    ...productInputSchema.parse(
      makeValidProductInput({
        name: 'Amber Stoneware Pitcher',
        slug: 'amber-stoneware-pitcher',
        categoryId: 'cat-home',
        subcategoryId: null,
        brand: 'Kala Studio',
        sku: 'VEY-HOM-002',
        sellingPrice: 2200,
        compareAtPrice: null,
        attributes: [{ key: 'Material', value: 'Stoneware' }],
      }),
    ),
    id: 'prod-a',
    searchKeywords: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    publishedAt: '2026-01-01T00:00:00.000Z',
  });

  const baseB = toPublicProduct({
    ...productInputSchema.parse(
      makeValidProductInput({
        name: 'Khadi Linen Kurta',
        slug: 'khadi-linen-kurta',
        categoryId: 'cat-fashion',
        subcategoryId: 'cat-fashion-women',
        brand: 'VEYORA Studio',
        sku: 'VEY-FSH-009',
        sellingPrice: 5200,
        compareAtPrice: 6000,
        attributes: [{ key: 'Material', value: 'Linen' }],
      }),
    ),
    id: 'prod-b',
    searchKeywords: [],
    createdAt: '2026-01-05T00:00:00.000Z',
    updatedAt: '2026-01-05T00:00:00.000Z',
    publishedAt: '2026-01-05T00:00:00.000Z',
  });

  const all: PublicProduct[] = [baseA, baseB];
  const categoryNames = { 'cat-home': 'Home & Kitchen', 'cat-fashion': 'Fashion' };

  // Search by category name (case-insensitive)
  const searchHome = filterAndSortPublicProducts(all, {
    query: 'kitchen',
    categoryNamesById: categoryNames,
  });
  assert.deepEqual(
    searchHome.map((p) => p.id),
    ['prod-a'],
  );

  // Search by SKU
  const searchSku = filterAndSortPublicProducts(all, { query: 'vey-fsh-009' });
  assert.deepEqual(
    searchSku.map((p) => p.id),
    ['prod-b'],
  );

  // Attribute filter
  const byMaterial = filterAndSortPublicProducts(all, {
    attributeKey: 'Material',
    attributeValue: 'Linen',
  });
  assert.deepEqual(
    byMaterial.map((p) => p.id),
    ['prod-b'],
  );

  // Sorting
  assert.deepEqual(
    filterAndSortPublicProducts(all, { sort: 'price_asc' }).map((p) => p.id),
    ['prod-a', 'prod-b'],
  );
  assert.deepEqual(
    filterAndSortPublicProducts(all, { sort: 'price_desc' }).map((p) => p.id),
    ['prod-b', 'prod-a'],
  );
  assert.deepEqual(
    filterAndSortPublicProducts(all, { sort: 'newest' }).map((p) => p.id),
    ['prod-b', 'prod-a'],
  );
  assert.deepEqual(
    filterAndSortPublicProducts(all, { sort: 'name_desc' }).map((p) => p.id),
    ['prod-b', 'prod-a'],
  );

  // Facets
  const facets = extractAvailableAttributeFacets(all);
  assert.deepEqual(facets, [{ key: 'Material', values: ['Linen', 'Stoneware'] }]);

  // Keywords
  const keywords = buildProductSearchKeywords({
    name: 'Khadi Linen Kurta',
    slug: 'khadi-linen-kurta',
    brand: 'VEYORA',
    sku: 'VEY-FSH-009',
    categoryName: 'Fashion',
  });
  assert.ok(keywords.includes('khadi'));
  assert.ok(keywords.includes('fashion'));

  // Pagination bounds
  const page1 = paginateItems([1, 2, 3, 4, 5], 1, 2);
  assert.deepEqual(page1.items, [1, 2]);
  assert.equal(page1.pagination.totalPages, 3);
  assert.equal(page1.pagination.hasNextPage, true);
  assert.equal(page1.pagination.hasPrevPage, false);

  const clampedPage = paginateItems([1, 2, 3], 99, 2);
  assert.equal(clampedPage.pagination.page, 2);
  assert.deepEqual(clampedPage.items, [3]);
});
