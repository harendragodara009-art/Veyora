import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  documentIdSchema,
  PRODUCT_STATUSES,
  slugSchema,
} from '../../src/schemas/catalogue.schema.ts';
import {
  createVerifyFirebaseTokenMiddleware,
  verifyFirebaseToken,
  type TokenVerifierFn,
} from '../middleware/verifyFirebaseToken.ts';
import {
  requireAdminPanelAccess,
  requireConfigWriter,
} from '../middleware/requireAdmin.ts';
import {
  FirestoreRestCatalogueRepository,
  type AdminWriteActor,
} from '../services/catalogueRepository.ts';
import {
  CatalogueService,
  CatalogueServiceError,
} from '../services/catalogueService.ts';
import { FirestoreRestError } from '../services/firestoreRestClient.ts';

const categoryActiveToggleSchema = z.object({
  isActive: z.boolean(),
});

const productStatusChangeSchema = z.object({
  status: z.enum(PRODUCT_STATUSES),
});

function handleRouteError(res: Response, err: unknown): void {
  if (err instanceof CatalogueServiceError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof FirestoreRestError) {
    if (err.status === 403 || err.code === 'PERMISSION_DENIED') {
      res.status(403).json({
        error:
          'Firestore denied this operation. Confirm that your Firebase account has a verified admin or editor Custom Claim and that security rules are deployed.',
        code: 'firestore/permission-denied',
      });
      return;
    }
    res.status(502).json({
      error: 'Catalogue data store request could not be completed. Please try again.',
      code: 'catalogue/upstream-error',
    });
    return;
  }
  res.status(500).json({
    error: 'An unexpected catalogue service error occurred.',
    code: 'catalogue/internal-error',
  });
}

function getWriteActor(req: Request): AdminWriteActor {
  const user = req.firebaseUser!;
  const role: 'admin' | 'editor' = user.role === 'editor' ? 'editor' : 'admin';
  return {
    uid: user.uid,
    role,
    idToken: req.firebaseRawToken ?? '',
  };
}

export function createPublicCatalogueRouter(service: CatalogueService): Router {
  const router = Router();

  // GET /api/catalogue/categories — active categories only
  router.get('/categories', async (_req: Request, res: Response) => {
    try {
      const result = await service.listPublicCategories();
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // GET /api/catalogue/categories/:slug — active category detail + active subcategories
  router.get('/categories/:slug', async (req: Request, res: Response) => {
    const slugParsed = slugSchema.safeParse(req.params.slug);
    if (!slugParsed.success) {
      res.status(400).json({ error: 'Invalid category slug format.', code: 'catalogue/invalid-slug' });
      return;
    }

    try {
      const result = await service.getPublicCategoryBySlug(slugParsed.data);
      if (!result) {
        res.status(404).json({ error: 'Category not found or inactive.', code: 'catalogue/not-found' });
        return;
      }
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // GET /api/catalogue/products — published products only, with filtering, sorting & pagination
  router.get('/products', async (req: Request, res: Response) => {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const pageSize = req.query.pageSize ? Number(req.query.pageSize) : 12;

      const result = await service.listPublicProducts({
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        subcategory: typeof req.query.subcategory === 'string' ? req.query.subcategory : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        attrKey: typeof req.query.attrKey === 'string' ? req.query.attrKey : undefined,
        attrValue: typeof req.query.attrValue === 'string' ? req.query.attrValue : undefined,
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
        page,
        pageSize,
      });

      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // GET /api/catalogue/products/:slug — published product detail only
  router.get('/products/:slug', async (req: Request, res: Response) => {
    const slugParsed = slugSchema.safeParse(req.params.slug);
    if (!slugParsed.success) {
      res.status(400).json({ error: 'Invalid product slug format.', code: 'catalogue/invalid-slug' });
      return;
    }

    try {
      const result = await service.getPublicProductBySlug(slugParsed.data);
      if (!result) {
        res.status(404).json({
          error: 'Product not found or not published.',
          code: 'catalogue/not-found',
        });
        return;
      }
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  return router;
}

export function createAdminCatalogueRouter(
  service: CatalogueService,
  tokenVerifier?: TokenVerifierFn,
): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  // All admin catalogue routes require a valid Firebase ID token
  router.use(authMiddleware);

  // =========================================================================
  // Admin Categories (Read: admin/editor/support | Write: admin/editor ONLY)
  // =========================================================================

  router.get('/categories', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const result = await service.listAdminCategories(req.firebaseRawToken ?? '');
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.post('/categories', requireConfigWriter, async (req: Request, res: Response) => {
    try {
      const category = await service.createAdminCategory(req.body, getWriteActor(req));
      res.status(201).json({ category });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.patch('/categories/:id', requireConfigWriter, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid category ID.', code: 'catalogue/invalid-id' });
      return;
    }

    try {
      const category = await service.updateAdminCategory(idParsed.data, req.body, getWriteActor(req));
      res.json({ category });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.patch(
    '/categories/:id/active',
    requireConfigWriter,
    async (req: Request, res: Response) => {
      const idParsed = documentIdSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid category ID.', code: 'catalogue/invalid-id' });
        return;
      }
      const bodyParsed = categoryActiveToggleSchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({ error: 'Provide a boolean isActive value.', code: 'catalogue/invalid-input' });
        return;
      }

      try {
        const category = await service.setAdminCategoryActive(
          idParsed.data,
          bodyParsed.data.isActive,
          getWriteActor(req),
        );
        res.json({ category });
      } catch (err) {
        handleRouteError(res, err);
      }
    },
  );

  // =========================================================================
  // Admin Products (Read: admin/editor/support | Write: admin/editor ONLY)
  // =========================================================================

  router.get('/products', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const pageSize = req.query.pageSize ? Number(req.query.pageSize) : 20;

      const result = await service.listAdminProducts(req.firebaseRawToken ?? '', {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        categoryId: typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined,
        page,
        pageSize,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.get('/products/:id', requireAdminPanelAccess, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid product ID.', code: 'catalogue/invalid-id' });
      return;
    }

    try {
      const product = await service.getAdminProductById(
        idParsed.data,
        req.firebaseRawToken ?? '',
      );
      if (!product) {
        res.status(404).json({ error: 'Product not found.', code: 'catalogue/not-found' });
        return;
      }
      res.json({ product });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.post('/products', requireConfigWriter, async (req: Request, res: Response) => {
    try {
      const product = await service.createAdminProduct(req.body, getWriteActor(req));
      res.status(201).json({ product });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.patch('/products/:id', requireConfigWriter, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid product ID.', code: 'catalogue/invalid-id' });
      return;
    }

    try {
      const product = await service.updateAdminProduct(idParsed.data, req.body, getWriteActor(req));
      res.json({ product });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.patch(
    '/products/:id/status',
    requireConfigWriter,
    async (req: Request, res: Response) => {
      const idParsed = documentIdSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid product ID.', code: 'catalogue/invalid-id' });
        return;
      }
      const bodyParsed = productStatusChangeSchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({
          error: 'Status must be one of: draft, published, archived.',
          code: 'catalogue/invalid-status',
        });
        return;
      }

      try {
        const product = await service.setAdminProductStatus(
          idParsed.data,
          bodyParsed.data.status,
          getWriteActor(req),
        );
        res.json({ product });
      } catch (err) {
        handleRouteError(res, err);
      }
    },
  );

  return router;
}

const defaultCatalogueService = new CatalogueService(new FirestoreRestCatalogueRepository());

export const publicCatalogueRouter = createPublicCatalogueRouter(defaultCatalogueService);
export const adminCatalogueRouter = createAdminCatalogueRouter(defaultCatalogueService);
