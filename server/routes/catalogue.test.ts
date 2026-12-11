import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { InMemoryCatalogueRepository } from '../services/catalogueRepository.ts';
import { CatalogueService } from '../services/catalogueService.ts';
import { createAdminCatalogueRouter, createPublicCatalogueRouter } from './catalogue.ts';
import type { DecodedTokenMinimal, TokenVerifierFn } from '../middleware/verifyFirebaseToken.ts';

const TOKENS: Record<string, DecodedTokenMinimal> = {
  'hdr.admin.sig': {
    uid: 'uid-admin-1',
    email: 'admin@veyora.example',
    email_verified: true,
    admin: true,
    role: 'admin',
  },
  'hdr.editor.sig': {
    uid: 'uid-editor-1',
    email: 'editor@veyora.example',
    email_verified: true,
    role: 'editor',
  },
  'hdr.support.sig': {
    uid: 'uid-support-1',
    email: 'support@veyora.example',
    email_verified: true,
    role: 'support',
  },
  'hdr.unverifiedAdmin.sig': {
    uid: 'uid-admin-unverified',
    email: 'unverified@veyora.example',
    email_verified: false,
    admin: true,
    role: 'admin',
  },
  'hdr.customer.sig': {
    uid: 'uid-customer-1',
    email: 'customer@veyora.example',
    email_verified: true,
    role: 'customer',
  },
};

const mockVerifier: TokenVerifierFn = async (token) => {
  const found = TOKENS[token];
  if (!found) {
    throw new Error('Invalid token');
  }
  return found;
};

async function startTestServer() {
  const repo = new InMemoryCatalogueRepository();
  const service = new CatalogueService(repo);
  const app = express();
  app.use(express.json());
  app.use('/api/catalogue', createPublicCatalogueRouter(service));
  app.use('/api/admin/catalogue', createAdminCatalogueRouter(service, mockVerifier));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    repo,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

async function apiFetch(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
) {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { status: res.status, json };
}

test('Admin catalogue endpoints enforce strict authentication and RBAC roles', async () => {
  const ctx = await startTestServer();
  try {
    // Unauthenticated rejected (401)
    assert.equal((await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories')).status, 401);
    assert.equal((await apiFetch(ctx.baseUrl, '/api/admin/catalogue/products')).status, 401);
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', { method: 'POST', body: {} }))
        .status,
      401,
    );

    // Forged token rejected (401)
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/catalogue/products', {
          token: 'hdr.forged.sig',
        })
      ).status,
      401,
    );

    // Customer rejected (403)
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/catalogue/products', {
          token: 'hdr.customer.sig',
        })
      ).status,
      403,
    );

    // Unverified admin rejected (403)
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
          token: 'hdr.unverifiedAdmin.sig',
        })
      ).status,
      403,
    );

    // Support can read admin catalogue (200) but cannot mutate (403)
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
          token: 'hdr.support.sig',
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
          method: 'POST',
          token: 'hdr.support.sig',
          body: { name: 'Fashion', slug: 'fashion' },
        })
      ).status,
      403,
    );

    // Editor and Admin can write (201)
    const editorCreate = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
      method: 'POST',
      token: 'hdr.editor.sig',
      body: { name: 'Fashion', slug: 'fashion', displayOrder: 1, isActive: true },
    });
    assert.equal(editorCreate.status, 201);
    assert.equal(ctx.repo.auditLog.length, 1);
    assert.equal(ctx.repo.auditLog[0]?.actorRole, 'editor');
  } finally {
    await ctx.close();
  }
});

test('Full category & product CRUD lifecycle, visibility isolation, search, filtering, sorting, and pagination', async () => {
  const ctx = await startTestServer();
  try {
    // 1. Public catalogue starts cleanly empty with no fake seed data
    const emptyCats = await apiFetch(ctx.baseUrl, '/api/catalogue/categories');
    assert.equal(emptyCats.status, 200);
    assert.deepEqual(emptyCats.json?.categories, []);

    const emptyProds = await apiFetch(ctx.baseUrl, '/api/catalogue/products');
    assert.equal(emptyProds.status, 200);
    assert.deepEqual(emptyProds.json?.products, []);

    // 2. Admin creates parent category & subcategory
    const fashionRes = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        name: 'Fashion',
        slug: 'fashion',
        description: 'Contemporary Indian everyday tailoring.',
        displayOrder: 1,
        isActive: true,
      },
    });
    assert.equal(fashionRes.status, 201);
    const fashionId = (fashionRes.json?.category as { id: string }).id;

    // Duplicate category slug -> 409
    const dupCat = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: { name: 'Fashion Duplicate', slug: 'fashion', displayOrder: 2, isActive: true },
    });
    assert.equal(dupCat.status, 409);

    const menRes = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/categories', {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        name: 'Men',
        slug: 'fashion-men',
        parentCategoryId: fashionId,
        displayOrder: 1,
        isActive: true,
      },
    });
    assert.equal(menRes.status, 201);
    const menId = (menRes.json?.category as { id: string }).id;

    // Cycle check: setting Fashion's parent to its child Men -> 400
    const cycleRes = await apiFetch(ctx.baseUrl, `/api/admin/catalogue/categories/${fashionId}`, {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: { parentCategoryId: menId },
    });
    assert.equal(cycleRes.status, 400);

    // Public category detail strips private updatedBy
    const publicCat = await apiFetch(ctx.baseUrl, '/api/catalogue/categories/fashion');
    assert.equal(publicCat.status, 200);
    assert.equal('updatedBy' in (publicCat.json?.category as Record<string, unknown>), false);

    // 3. Create draft product without images -> hidden from public storefront
    const draftRes = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/products', {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        name: 'Khadi Bandhgala Jacket',
        slug: 'khadi-bandhgala-jacket',
        shortDescription: 'Structured khadi wool-cotton jacket tailored in small batches.',
        fullDescription:
          'Cut in a clean architectural silhouette using handspun khadi cotton-wool blend with breathable cotton lining.',
        categoryId: fashionId,
        subcategoryId: menId,
        brand: 'VEYORA Studio',
        sku: 'VEY-FSH-101',
        imageUrls: [],
        sellingPrice: 8900,
        compareAtPrice: 10500,
        currency: 'INR',
        status: 'draft',
        availability: 'in_stock',
        attributes: [{ key: 'Material', value: 'Khadi' }],
      },
    });
    assert.equal(draftRes.status, 201);
    const draftId = (draftRes.json?.product as { id: string }).id;

    // Draft is invisible publicly
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/catalogue/products/khadi-bandhgala-jacket')).status,
      404,
    );
    assert.equal(
      ((await apiFetch(ctx.baseUrl, '/api/catalogue/products')).json?.products as unknown[]).length,
      0,
    );

    // Publishing without image rejected (400)
    const badPublish = await apiFetch(
      ctx.baseUrl,
      `/api/admin/catalogue/products/${draftId}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { status: 'published' },
      },
    );
    assert.equal(badPublish.status, 400);

    // Add valid HTTPS image and publish (200)
    const publishedRes = await apiFetch(ctx.baseUrl, `/api/admin/catalogue/products/${draftId}`, {
      method: 'PATCH',
      token: 'hdr.admin.sig',
      body: {
        imageUrls: ['https://cdn.veyora.in/products/bandhgala-1.jpg'],
        status: 'published',
      },
    });
    assert.equal(publishedRes.status, 200);

    // Duplicate SKU rejected (409)
    const dupSku = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/products', {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        name: 'Second Jacket',
        slug: 'second-jacket',
        shortDescription: 'Another jacket attempting to reuse an existing SKU.',
        fullDescription:
          'This product attempts to reuse SKU VEY-FSH-101 and must be rejected with 409 conflict.',
        categoryId: fashionId,
        sku: 'VEY-FSH-101',
        imageUrls: ['https://cdn.veyora.in/products/second.jpg'],
        sellingPrice: 5000,
        status: 'published',
      },
    });
    assert.equal(dupSku.status, 409);

    // Create a second published product to test search, facets, sorting, and pagination
    const secondProdRes = await apiFetch(ctx.baseUrl, '/api/admin/catalogue/products', {
      method: 'POST',
      token: 'hdr.admin.sig',
      body: {
        name: 'Indigo Linen Shirt',
        slug: 'indigo-linen-shirt',
        shortDescription: 'Natural indigo dyed pure linen shirt for warm climates.',
        fullDescription:
          'Woven from pure Belgian flax and dyed in small natural indigo vats for an understated everyday drape.',
        categoryId: fashionId,
        subcategoryId: menId,
        brand: 'VEYORA Studio',
        sku: 'VEY-FSH-102',
        imageUrls: ['https://cdn.veyora.in/products/indigo-shirt.jpg'],
        sellingPrice: 3600,
        compareAtPrice: null,
        currency: 'INR',
        status: 'published',
        availability: 'in_stock',
        attributes: [{ key: 'Material', value: 'Linen' }],
      },
    });
    assert.equal(secondProdRes.status, 201);

    // 4. Public detail exposes published product cleanly without updatedBy/searchKeywords
    const pdp = await apiFetch(ctx.baseUrl, '/api/catalogue/products/khadi-bandhgala-jacket');
    assert.equal(pdp.status, 200);
    const pdpProduct = pdp.json?.product as Record<string, unknown>;
    assert.equal('updatedBy' in pdpProduct, false);
    assert.equal('searchKeywords' in pdpProduct, false);
    assert.equal((pdp.json?.relatedProducts as unknown[]).length, 1);

    // 5. Public search, attribute filter, sorting, pagination
    const searchRes = await apiFetch(ctx.baseUrl, '/api/catalogue/products?q=indigo');
    assert.equal(searchRes.status, 200);
    assert.deepEqual(
      (searchRes.json?.products as Array<{ slug: string }>).map((p) => p.slug),
      ['indigo-linen-shirt'],
    );

    const attrRes = await apiFetch(
      ctx.baseUrl,
      '/api/catalogue/products?attrKey=Material&attrValue=Khadi',
    );
    assert.equal(attrRes.status, 200);
    assert.deepEqual(
      (attrRes.json?.products as Array<{ slug: string }>).map((p) => p.slug),
      ['khadi-bandhgala-jacket'],
    );

    const sortedPaged = await apiFetch(
      ctx.baseUrl,
      '/api/catalogue/products?sort=price_asc&page=1&pageSize=1',
    );
    assert.equal(sortedPaged.status, 200);
    assert.deepEqual(
      (sortedPaged.json?.products as Array<{ slug: string }>).map((p) => p.slug),
      ['indigo-linen-shirt'],
    );
    assert.equal((sortedPaged.json?.pagination as { totalPages: number }).totalPages, 2);

    // 6. Archiving hides product from public storefront
    const archiveRes = await apiFetch(
      ctx.baseUrl,
      `/api/admin/catalogue/products/${draftId}/status`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { status: 'archived' },
      },
    );
    assert.equal(archiveRes.status, 200);
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/catalogue/products/khadi-bandhgala-jacket')).status,
      404,
    );

    // 7. Deactivating parent category hides category AND its remaining published products publicly
    const deactivateCat = await apiFetch(
      ctx.baseUrl,
      `/api/admin/catalogue/categories/${fashionId}/active`,
      {
        method: 'PATCH',
        token: 'hdr.admin.sig',
        body: { isActive: false },
      },
    );
    assert.equal(deactivateCat.status, 200);
    assert.equal((await apiFetch(ctx.baseUrl, '/api/catalogue/categories/fashion')).status, 404);
    assert.equal(
      (await apiFetch(ctx.baseUrl, '/api/catalogue/products/indigo-linen-shirt')).status,
      404,
    );
  } finally {
    await ctx.close();
  }
});
