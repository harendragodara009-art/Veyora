import crypto from 'node:crypto';
import {
  categoryRecordSchema,
  productRecordSchema,
  type CategoryRecord,
  type ProductRecord,
} from '../../src/schemas/catalogue.schema.ts';
import {
  firestoreRestCommitWrites,
  firestoreRestGetDocument,
  firestoreRestRunQuery,
  toFirestoreValue,
  type FirestoreRestValue,
} from './firestoreRestClient.ts';

export interface AdminWriteActor {
  uid: string;
  role: 'admin' | 'editor';
  idToken: string;
}

export interface CatalogueRepository {
  listActiveCategories(limit?: number): Promise<CategoryRecord[]>;
  listAllCategories(authToken: string, limit?: number): Promise<CategoryRecord[]>;
  getCategoryById(id: string, authToken?: string): Promise<CategoryRecord | null>;
  createCategory(
    record: Omit<CategoryRecord, 'createdAt' | 'updatedAt'>,
    actor: AdminWriteActor,
  ): Promise<CategoryRecord>;
  updateCategory(
    record: CategoryRecord,
    actor: AdminWriteActor,
    auditAction: string,
  ): Promise<CategoryRecord>;

  listPublishedProducts(limit?: number): Promise<ProductRecord[]>;
  listAllProducts(authToken: string, limit?: number): Promise<ProductRecord[]>;
  getProductById(id: string, authToken?: string): Promise<ProductRecord | null>;
  createProduct(
    record: Omit<ProductRecord, 'createdAt' | 'updatedAt' | 'publishedAt'>,
    actor: AdminWriteActor,
  ): Promise<ProductRecord>;
  updateProduct(
    record: ProductRecord,
    actor: AdminWriteActor,
    auditAction: string,
    setPublishedAtServerTime: boolean,
  ): Promise<ProductRecord>;
}

function safeParseCategory(raw: Record<string, unknown>): CategoryRecord | null {
  const parsed = categoryRecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function safeParseProduct(raw: Record<string, unknown>): ProductRecord | null {
  const parsed = productRecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function buildAuditWrite(actor: AdminWriteActor, action: string, targetPath: string) {
  const logId = `audit_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return {
    collectionId: 'adminAuditLogs',
    docId: logId,
    fields: {
      actorUid: toFirestoreValue(actor.uid),
      actorRole: toFirestoreValue(actor.role),
      action: toFirestoreValue(action),
      targetPath: toFirestoreValue(targetPath),
    },
    serverTimestampFields: ['createdAt'],
    existsPrecondition: false,
  };
}

function buildCategoryFields(
  record: Omit<CategoryRecord, 'createdAt' | 'updatedAt'> & { createdAt?: string },
  actorUid: string,
  includeCreatedAt: boolean,
): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {
    name: toFirestoreValue(record.name),
    slug: toFirestoreValue(record.slug),
    description: toFirestoreValue(record.description),
    imageUrl: toFirestoreValue(record.imageUrl),
    parentCategoryId: toFirestoreValue(record.parentCategoryId),
    displayOrder: toFirestoreValue(record.displayOrder, { asInteger: true }),
    isActive: toFirestoreValue(record.isActive),
    seoTitle: toFirestoreValue(record.seoTitle),
    seoDescription: toFirestoreValue(record.seoDescription),
    updatedBy: toFirestoreValue(actorUid),
  };

  if (includeCreatedAt && record.createdAt) {
    fields.createdAt = toFirestoreValue(record.createdAt, { asTimestamp: true });
  }

  return fields;
}

function buildProductFields(
  record: Omit<ProductRecord, 'createdAt' | 'updatedAt' | 'publishedAt'> & {
    createdAt?: string;
    publishedAt?: string | null;
  },
  actorUid: string,
  includeCreatedAt: boolean,
  includePublishedAtValue: boolean,
): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {
    name: toFirestoreValue(record.name),
    slug: toFirestoreValue(record.slug),
    shortDescription: toFirestoreValue(record.shortDescription),
    fullDescription: toFirestoreValue(record.fullDescription),
    categoryId: toFirestoreValue(record.categoryId),
    subcategoryId: toFirestoreValue(record.subcategoryId),
    brand: toFirestoreValue(record.brand),
    sku: toFirestoreValue(record.sku),
    imageUrls: toFirestoreValue(record.imageUrls),
    galleryImageUrls: toFirestoreValue(record.galleryImageUrls),
    sellingPrice: toFirestoreValue(record.sellingPrice),
    compareAtPrice: toFirestoreValue(record.compareAtPrice),
    currency: toFirestoreValue(record.currency),
    status: toFirestoreValue(record.status),
    availability: toFirestoreValue(record.availability),
    attributes: toFirestoreValue(record.attributes),
    variants: toFirestoreValue(record.variants),
    seoTitle: toFirestoreValue(record.seoTitle),
    seoDescription: toFirestoreValue(record.seoDescription),
    searchKeywords: toFirestoreValue(record.searchKeywords),
    updatedBy: toFirestoreValue(actorUid),
  };

  if (includeCreatedAt && record.createdAt) {
    fields.createdAt = toFirestoreValue(record.createdAt, { asTimestamp: true });
  }

  if (includePublishedAtValue) {
    fields.publishedAt =
      record.publishedAt === null || record.publishedAt === undefined
        ? { nullValue: null }
        : toFirestoreValue(record.publishedAt, { asTimestamp: true });
  }

  return fields;
}

export class FirestoreRestCatalogueRepository implements CatalogueRepository {
  async listActiveCategories(limit = 200): Promise<CategoryRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'categories',
      whereField: 'isActive',
      whereValue: true,
      limit,
    });
    return rows.map(safeParseCategory).filter((c): c is CategoryRecord => c !== null);
  }

  async listAllCategories(authToken: string, limit = 200): Promise<CategoryRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'categories',
      limit,
      bearerToken: authToken,
    });
    return rows.map(safeParseCategory).filter((c): c is CategoryRecord => c !== null);
  }

  async getCategoryById(id: string, authToken?: string): Promise<CategoryRecord | null> {
    const raw = await firestoreRestGetDocument({
      collectionId: 'categories',
      docId: id,
      bearerToken: authToken,
    });
    return raw ? safeParseCategory(raw) : null;
  }

  async createCategory(
    record: Omit<CategoryRecord, 'createdAt' | 'updatedAt'>,
    actor: AdminWriteActor,
  ): Promise<CategoryRecord> {
    const { commitTime } = await firestoreRestCommitWrites({
      bearerToken: actor.idToken,
      writes: [
        {
          collectionId: 'categories',
          docId: record.id,
          fields: buildCategoryFields(record, actor.uid, false),
          serverTimestampFields: ['createdAt', 'updatedAt'],
          existsPrecondition: false,
        },
        buildAuditWrite(actor, 'catalogue.category.create', `categories/${record.id}`),
      ],
    });

    return {
      ...record,
      createdAt: commitTime,
      updatedAt: commitTime,
      updatedBy: actor.uid,
    };
  }

  async updateCategory(
    record: CategoryRecord,
    actor: AdminWriteActor,
    auditAction: string,
  ): Promise<CategoryRecord> {
    const { commitTime } = await firestoreRestCommitWrites({
      bearerToken: actor.idToken,
      writes: [
        {
          collectionId: 'categories',
          docId: record.id,
          fields: buildCategoryFields(record, actor.uid, true),
          serverTimestampFields: ['updatedAt'],
          existsPrecondition: true,
        },
        buildAuditWrite(actor, auditAction, `categories/${record.id}`),
      ],
    });

    return {
      ...record,
      updatedAt: commitTime,
      updatedBy: actor.uid,
    };
  }

  async listPublishedProducts(limit = 200): Promise<ProductRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'products',
      whereField: 'status',
      whereValue: 'published',
      limit,
    });
    return rows.map(safeParseProduct).filter((p): p is ProductRecord => p !== null);
  }

  async listAllProducts(authToken: string, limit = 200): Promise<ProductRecord[]> {
    const rows = await firestoreRestRunQuery({
      collectionId: 'products',
      limit,
      bearerToken: authToken,
    });
    return rows.map(safeParseProduct).filter((p): p is ProductRecord => p !== null);
  }

  async getProductById(id: string, authToken?: string): Promise<ProductRecord | null> {
    const raw = await firestoreRestGetDocument({
      collectionId: 'products',
      docId: id,
      bearerToken: authToken,
    });
    return raw ? safeParseProduct(raw) : null;
  }

  async createProduct(
    record: Omit<ProductRecord, 'createdAt' | 'updatedAt' | 'publishedAt'>,
    actor: AdminWriteActor,
  ): Promise<ProductRecord> {
    const isPublished = record.status === 'published';
    const serverTimestampFields = isPublished
      ? ['createdAt', 'updatedAt', 'publishedAt']
      : ['createdAt', 'updatedAt'];

    const { commitTime } = await firestoreRestCommitWrites({
      bearerToken: actor.idToken,
      writes: [
        {
          collectionId: 'products',
          docId: record.id,
          fields: buildProductFields(
            { ...record, publishedAt: null },
            actor.uid,
            false,
            !isPublished,
          ),
          serverTimestampFields,
          existsPrecondition: false,
        },
        buildAuditWrite(actor, 'catalogue.product.create', `products/${record.id}`),
      ],
    });

    return {
      ...record,
      createdAt: commitTime,
      updatedAt: commitTime,
      publishedAt: isPublished ? commitTime : null,
      updatedBy: actor.uid,
    };
  }

  async updateProduct(
    record: ProductRecord,
    actor: AdminWriteActor,
    auditAction: string,
    setPublishedAtServerTime: boolean,
  ): Promise<ProductRecord> {
    const serverTimestampFields = setPublishedAtServerTime
      ? ['updatedAt', 'publishedAt']
      : ['updatedAt'];

    const { commitTime } = await firestoreRestCommitWrites({
      bearerToken: actor.idToken,
      writes: [
        {
          collectionId: 'products',
          docId: record.id,
          fields: buildProductFields(
            record,
            actor.uid,
            true,
            !setPublishedAtServerTime,
          ),
          serverTimestampFields,
          existsPrecondition: true,
        },
        buildAuditWrite(actor, auditAction, `products/${record.id}`),
      ],
    });

    return {
      ...record,
      updatedAt: commitTime,
      publishedAt: setPublishedAtServerTime ? commitTime : record.publishedAt,
      updatedBy: actor.uid,
    };
  }
}

/**
 * Deterministic in-memory repository for automated unit & Express API tests.
 * Never used in production runtime.
 */
export class InMemoryCatalogueRepository implements CatalogueRepository {
  categories = new Map<string, CategoryRecord>();
  products = new Map<string, ProductRecord>();
  auditLog: Array<{ actorUid: string; actorRole: string; action: string; targetPath: string }> = [];

  async listActiveCategories(limit = 200): Promise<CategoryRecord[]> {
    return Array.from(this.categories.values())
      .filter((c) => c.isActive)
      .slice(0, limit);
  }

  async listAllCategories(_authToken: string, limit = 200): Promise<CategoryRecord[]> {
    return Array.from(this.categories.values()).slice(0, limit);
  }

  async getCategoryById(id: string): Promise<CategoryRecord | null> {
    return this.categories.get(id) ?? null;
  }

  async createCategory(
    record: Omit<CategoryRecord, 'createdAt' | 'updatedAt'>,
    actor: AdminWriteActor,
  ): Promise<CategoryRecord> {
    const now = new Date().toISOString();
    const created: CategoryRecord = {
      ...record,
      createdAt: now,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    this.categories.set(created.id, created);
    this.auditLog.push({
      actorUid: actor.uid,
      actorRole: actor.role,
      action: 'catalogue.category.create',
      targetPath: `categories/${created.id}`,
    });
    return created;
  }

  async updateCategory(
    record: CategoryRecord,
    actor: AdminWriteActor,
    auditAction: string,
  ): Promise<CategoryRecord> {
    const now = new Date().toISOString();
    const updated: CategoryRecord = {
      ...record,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    this.categories.set(updated.id, updated);
    this.auditLog.push({
      actorUid: actor.uid,
      actorRole: actor.role,
      action: auditAction,
      targetPath: `categories/${updated.id}`,
    });
    return updated;
  }

  async listPublishedProducts(limit = 200): Promise<ProductRecord[]> {
    return Array.from(this.products.values())
      .filter((p) => p.status === 'published')
      .slice(0, limit);
  }

  async listAllProducts(_authToken: string, limit = 200): Promise<ProductRecord[]> {
    return Array.from(this.products.values()).slice(0, limit);
  }

  async getProductById(id: string): Promise<ProductRecord | null> {
    return this.products.get(id) ?? null;
  }

  async createProduct(
    record: Omit<ProductRecord, 'createdAt' | 'updatedAt' | 'publishedAt'>,
    actor: AdminWriteActor,
  ): Promise<ProductRecord> {
    const now = new Date().toISOString();
    const created: ProductRecord = {
      ...record,
      createdAt: now,
      updatedAt: now,
      publishedAt: record.status === 'published' ? now : null,
      updatedBy: actor.uid,
    };
    this.products.set(created.id, created);
    this.auditLog.push({
      actorUid: actor.uid,
      actorRole: actor.role,
      action: 'catalogue.product.create',
      targetPath: `products/${created.id}`,
    });
    return created;
  }

  async updateProduct(
    record: ProductRecord,
    actor: AdminWriteActor,
    auditAction: string,
    setPublishedAtServerTime: boolean,
  ): Promise<ProductRecord> {
    const now = new Date().toISOString();
    const updated: ProductRecord = {
      ...record,
      updatedAt: now,
      publishedAt: setPublishedAtServerTime ? now : record.publishedAt,
      updatedBy: actor.uid,
    };
    this.products.set(updated.id, updated);
    this.auditLog.push({
      actorUid: actor.uid,
      actorRole: actor.role,
      action: auditAction,
      targetPath: `products/${updated.id}`,
    });
    return updated;
  }
}
