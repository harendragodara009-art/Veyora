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
import { FirestoreRestCommerceRepository } from '../services/commerceRepository.ts';
import { CommerceService, CommerceServiceError } from '../services/commerceService.ts';
import { FirestoreRestError } from '../services/firestoreRestClient.ts';
import { createDefaultPaymentAdapter } from '../services/paymentProvider.ts';
import { defaultInventoryService } from './inventory.ts';

function handleCommerceError(res: Response, err: unknown): void {
  if (err instanceof CommerceServiceError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof FirestoreRestError) {
    if (err.status === 403 || err.code === 'PERMISSION_DENIED') {
      res.status(403).json({
        error: 'Access denied by Firestore security rules for this resource.',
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
        error: 'Resource changed concurrently. Refresh and try again.',
        code: 'commerce/concurrent-modification',
      });
      return;
    }
    res.status(502).json({
      error: 'Commerce data store request could not be completed. Please try again.',
      code: 'commerce/upstream-error',
    });
    return;
  }
  res.status(500).json({
    error: 'An unexpected commerce service error occurred.',
    code: 'commerce/internal-error',
  });
}

export function createPaymentPublicRouter(service: CommerceService): Router {
  const router = Router();

  // Public non-secret payment availability status (disabled by default in Phase 06)
  router.get('/config', (_req: Request, res: Response) => {
    res.json({ payment: service.getPaymentPublicConfig() });
  });

  return router;
}

export function createCheckoutRouter(
  service: CommerceService,
  tokenVerifier?: TokenVerifierFn,
): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  router.use(authMiddleware);

  // POST /api/checkout/quote — server-authoritative checkout price quote
  router.post('/quote', async (req: Request, res: Response) => {
    try {
      const quote = await service.generateCheckoutQuote({
        uid: req.firebaseUser!.uid,
        bearerToken: req.firebaseRawToken ?? '',
        rawBody: req.body,
      });
      res.json({ quote });
    } catch (err) {
      handleCommerceError(res, err);
    }
  });

  return router;
}

export function createCustomerOrdersRouter(
  service: CommerceService,
  tokenVerifier?: TokenVerifierFn,
): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  router.use(authMiddleware);

  // GET /api/orders — authenticated customer's own order history
  router.get('/', async (req: Request, res: Response) => {
    try {
      const result = await service.listCustomerOrders(
        req.firebaseUser!.uid,
        req.firebaseRawToken ?? '',
      );
      res.json(result);
    } catch (err) {
      handleCommerceError(res, err);
    }
  });

  // GET /api/orders/:orderId — authenticated customer's single order detail (owner-only)
  router.get('/:orderId', async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.orderId);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid order identifier.', code: 'orders/invalid-id' });
      return;
    }

    try {
      const order = await service.getCustomerOrderById(
        req.firebaseUser!.uid,
        idParsed.data,
        req.firebaseRawToken ?? '',
      );
      res.json({ order });
    } catch (err) {
      handleCommerceError(res, err);
    }
  });

  return router;
}

export function createAdminOrdersRouter(
  service: CommerceService,
  tokenVerifier?: TokenVerifierFn,
): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  router.use(authMiddleware);

  // GET /api/admin/orders — admin/editor/support paginated listing
  router.get('/', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const result = await service.listAdminOrders(req.firebaseRawToken ?? '', {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
        toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 20,
      });
      res.json(result);
    } catch (err) {
      handleCommerceError(res, err);
    }
  });

  // GET /api/admin/orders/:id — admin/editor/support single order detail
  router.get('/:id', requireAdminPanelAccess, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid order identifier.', code: 'orders/invalid-id' });
      return;
    }

    try {
      const order = await service.getAdminOrderById(idParsed.data, req.firebaseRawToken ?? '');
      res.json({ order });
    } catch (err) {
      handleCommerceError(res, err);
    }
  });

  // PATCH /api/admin/orders/:id/status — strictly verified admin ONLY (support & editor receive 403)
  router.patch('/:id/status', requireStrictAdmin, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid order identifier.', code: 'orders/invalid-id' });
      return;
    }

    try {
      const order = await service.updateAdminOrderStatus({
        orderId: idParsed.data,
        rawBody: req.body,
        actorUid: req.firebaseUser!.uid,
        adminBearerToken: req.firebaseRawToken ?? '',
      });
      res.json({ order });
    } catch (err) {
      handleCommerceError(res, err);
    }
  });

  return router;
}

export const defaultCommerceService = new CommerceService({
  commerceRepo: new FirestoreRestCommerceRepository(),
  catalogueRepo: new FirestoreRestCatalogueRepository(),
  paymentAdapter: createDefaultPaymentAdapter(),
  inventoryService: defaultInventoryService,
});

export const paymentPublicRouter = createPaymentPublicRouter(defaultCommerceService);
export const checkoutRouter = createCheckoutRouter(defaultCommerceService);
export const customerOrdersRouter = createCustomerOrdersRouter(defaultCommerceService);
export const adminOrdersRouter = createAdminOrdersRouter(defaultCommerceService);
