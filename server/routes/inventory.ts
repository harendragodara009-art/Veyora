import { Router, type Request, type Response } from 'express';
import { documentIdSchema } from '../../src/schemas/catalogue.schema.ts';
import {
  createVerifyFirebaseTokenMiddleware,
  verifyFirebaseToken,
  type TokenVerifierFn,
} from '../middleware/verifyFirebaseToken.ts';
import {
  requireAdminPanelAccess,
  requireStrictAdmin,
} from '../middleware/requireAdmin.ts';
import { FirestoreRestCatalogueRepository } from '../services/catalogueRepository.ts';
import { FirestoreRestError } from '../services/firestoreRestClient.ts';
import { FirestoreRestInventoryRepository } from '../services/inventoryRepository.ts';
import {
  InventoryService,
  InventoryServiceError,
} from '../services/inventoryService.ts';

function handleInventoryError(res: Response, err: unknown): void {
  if (err instanceof InventoryServiceError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof FirestoreRestError) {
    if (err.status === 403 || err.code === 'PERMISSION_DENIED') {
      res.status(403).json({
        error: 'Access denied by Firestore security rules for this inventory operation.',
        code: 'firestore/permission-denied',
      });
      return;
    }
    if (
      err.status === 409 ||
      err.code === 'FAILED_PRECONDITION' ||
      err.code === 'ABORTED' ||
      err.code === 'ALREADY_EXISTS'
    ) {
      res.status(409).json({
        error: 'Inventory changed concurrently. Refresh and try again.',
        code: 'inventory/concurrent-modification',
      });
      return;
    }
    res.status(502).json({
      error: 'Inventory data store request could not be completed. Please try again.',
      code: 'inventory/upstream-error',
    });
    return;
  }
  res.status(500).json({
    error: 'An unexpected inventory service error occurred.',
    code: 'inventory/internal-error',
  });
}

export function createPublicInventoryRouter(service: InventoryService): Router {
  const router = Router();

  // GET /api/inventory/availability — non-sensitive customer availability map (zero stock counts)
  router.get('/availability', async (req: Request, res: Response) => {
    try {
      const rawIds = typeof req.query.productIds === 'string' ? req.query.productIds : '';
      const productIds = rawIds
        ? rawIds
            .split(',')
            .map((id) => id.trim())
            .filter((id) => documentIdSchema.safeParse(id).success)
            .slice(0, 100)
        : undefined;

      const availability = await service.getPublicAvailabilityMap(productIds);
      res.json({ availability });
    } catch (err) {
      handleInventoryError(res, err);
    }
  });

  // GET /api/inventory/availability/:productId — single product customer-safe availability
  router.get('/availability/:productId', async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.productId);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid product identifier.', code: 'inventory/invalid-id' });
      return;
    }

    try {
      const availability = await service.getPublicAvailabilityForProduct(idParsed.data);
      res.json({ availability });
    } catch (err) {
      handleInventoryError(res, err);
    }
  });

  return router;
}

export function createAdminInventoryRouter(
  service: InventoryService,
  tokenVerifier?: TokenVerifierFn,
): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  router.use(authMiddleware);

  // GET /api/admin/inventory — paginated inventory dashboard + server-derived summary metrics
  router.get('/', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const result = await service.listAdminInventory(req.firebaseRawToken ?? '', {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        categoryId: typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        tracking: typeof req.query.tracking === 'string' ? req.query.tracking : undefined,
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 20,
      });
      res.json(result);
    } catch (err) {
      handleInventoryError(res, err);
    }
  });

  // GET /api/admin/inventory/summary — low-stock, out-of-stock, recent movements & inactive notification status
  router.get('/summary', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const result = await service.getLowStockSummary(req.firebaseRawToken ?? '');
      res.json(result);
    } catch (err) {
      handleInventoryError(res, err);
    }
  });

  // GET /api/admin/inventory/movements — filterable paginated append-only movement ledger
  router.get('/movements', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const result = await service.listInventoryMovements(req.firebaseRawToken ?? '', {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        productId: typeof req.query.productId === 'string' ? req.query.productId : undefined,
        movementType:
          typeof req.query.movementType === 'string' ? req.query.movementType : undefined,
        fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
        toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
      });
      res.json(result);
    } catch (err) {
      handleInventoryError(res, err);
    }
  });

  // GET /api/admin/inventory/:productId — product inventory detail + product movement history
  router.get('/:productId', requireAdminPanelAccess, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.productId);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid product identifier.', code: 'inventory/invalid-id' });
      return;
    }

    try {
      const detail = await service.getAdminInventoryDetail(
        idParsed.data,
        req.firebaseRawToken ?? '',
      );
      res.json(detail);
    } catch (err) {
      handleInventoryError(res, err);
    }
  });

  // POST /api/admin/inventory/:productId/initialize — strict admin ONLY
  router.post(
    '/:productId/initialize',
    requireStrictAdmin,
    async (req: Request, res: Response) => {
      const idParsed = documentIdSchema.safeParse(req.params.productId);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid product identifier.', code: 'inventory/invalid-id' });
        return;
      }

      try {
        const result = await service.initializeInventory({
          productId: idParsed.data,
          rawBody: req.body,
          actorUid: req.firebaseUser!.uid,
          adminBearerToken: req.firebaseRawToken ?? '',
        });
        res.status(result.idempotentReplay ? 200 : 201).json(result);
      } catch (err) {
        handleInventoryError(res, err);
      }
    },
  );

  // POST /api/admin/inventory/:productId/receive — strict admin ONLY
  router.post(
    '/:productId/receive',
    requireStrictAdmin,
    async (req: Request, res: Response) => {
      const idParsed = documentIdSchema.safeParse(req.params.productId);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid product identifier.', code: 'inventory/invalid-id' });
        return;
      }

      try {
        const result = await service.receiveStock({
          productId: idParsed.data,
          rawBody: req.body,
          actorUid: req.firebaseUser!.uid,
          adminBearerToken: req.firebaseRawToken ?? '',
        });
        res.json(result);
      } catch (err) {
        handleInventoryError(res, err);
      }
    },
  );

  // POST /api/admin/inventory/:productId/adjust — strict admin ONLY
  router.post(
    '/:productId/adjust',
    requireStrictAdmin,
    async (req: Request, res: Response) => {
      const idParsed = documentIdSchema.safeParse(req.params.productId);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid product identifier.', code: 'inventory/invalid-id' });
        return;
      }

      try {
        const result = await service.adjustStock({
          productId: idParsed.data,
          rawBody: req.body,
          actorUid: req.firebaseUser!.uid,
          adminBearerToken: req.firebaseRawToken ?? '',
        });
        res.json(result);
      } catch (err) {
        handleInventoryError(res, err);
      }
    },
  );

  // PATCH /api/admin/inventory/:productId/tracking — strict admin ONLY
  router.patch(
    '/:productId/tracking',
    requireStrictAdmin,
    async (req: Request, res: Response) => {
      const idParsed = documentIdSchema.safeParse(req.params.productId);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid product identifier.', code: 'inventory/invalid-id' });
        return;
      }

      try {
        const result = await service.updateTrackingConfig({
          productId: idParsed.data,
          rawBody: req.body,
          actorUid: req.firebaseUser!.uid,
          adminBearerToken: req.firebaseRawToken ?? '',
        });
        res.json(result);
      } catch (err) {
        handleInventoryError(res, err);
      }
    },
  );

  return router;
}

export const defaultInventoryService = new InventoryService({
  inventoryRepo: new FirestoreRestInventoryRepository(),
  catalogueRepo: new FirestoreRestCatalogueRepository(),
});

export const publicInventoryRouter = createPublicInventoryRouter(defaultInventoryService);
export const adminInventoryRouter = createAdminInventoryRouter(defaultInventoryService);
