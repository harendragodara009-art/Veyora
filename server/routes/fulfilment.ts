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
import { CommerceService, CommerceServiceError } from '../services/commerceService.ts';
import { FirestoreRestError } from '../services/firestoreRestClient.ts';
import { defaultCommerceService } from './commerce.ts';

function handleFulfilmentError(res: Response, err: unknown): void {
  if (err instanceof CommerceServiceError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof FirestoreRestError) {
    if (err.status === 403 || err.code === 'PERMISSION_DENIED') {
      res.status(403).json({
        error: 'Access denied by Firestore security rules for this fulfilment operation.',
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
        error: 'Order or inventory record changed concurrently. Refresh and try again.',
        code: 'fulfilment/concurrent-modification',
      });
      return;
    }
    res.status(502).json({
      error: 'Fulfilment data store request could not be completed. Please try again.',
      code: 'fulfilment/upstream-error',
    });
    return;
  }
  res.status(500).json({
    error: 'An unexpected fulfilment service error occurred.',
    code: 'fulfilment/internal-error',
  });
}

export function createAdminFulfilmentRouter(
  service: CommerceService,
  tokenVerifier?: TokenVerifierFn,
): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  router.use(authMiddleware);

  // GET /api/admin/fulfilment — paginated fulfilment queue + server-derived real status summary
  router.get('/', requireAdminPanelAccess, async (req: Request, res: Response) => {
    try {
      const result = await service.listAdminOrders(req.firebaseRawToken ?? '', {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        reservationStatus:
          typeof req.query.reservationStatus === 'string'
            ? req.query.reservationStatus
            : undefined,
        fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
        toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 20,
      });
      res.json(result);
    } catch (err) {
      handleFulfilmentError(res, err);
    }
  });

  // GET /api/admin/fulfilment/:orderId — order fulfilment detail with immutable snapshots & audit history
  router.get('/:orderId', requireAdminPanelAccess, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.orderId);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid order identifier.', code: 'orders/invalid-id' });
      return;
    }

    try {
      const order = await service.getAdminOrderById(idParsed.data, req.firebaseRawToken ?? '');
      res.json({ order });
    } catch (err) {
      handleFulfilmentError(res, err);
    }
  });

  // PATCH /api/admin/fulfilment/:orderId/status — strict admin ONLY
  router.patch('/:orderId/status', requireStrictAdmin, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.orderId);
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
      handleFulfilmentError(res, err);
    }
  });

  // POST /api/admin/fulfilment/:orderId/reserve — strict admin ONLY (paid/authorized orders only)
  router.post('/:orderId/reserve', requireStrictAdmin, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.orderId);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid order identifier.', code: 'orders/invalid-id' });
      return;
    }

    try {
      const result = await service.reserveOrderInventory({
        orderId: idParsed.data,
        rawBody: req.body,
        actorUid: req.firebaseUser!.uid,
        adminBearerToken: req.firebaseRawToken ?? '',
      });
      res.json(result);
    } catch (err) {
      handleFulfilmentError(res, err);
    }
  });

  // POST /api/admin/fulfilment/:orderId/release — strict admin ONLY
  router.post('/:orderId/release', requireStrictAdmin, async (req: Request, res: Response) => {
    const idParsed = documentIdSchema.safeParse(req.params.orderId);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid order identifier.', code: 'orders/invalid-id' });
      return;
    }

    try {
      const result = await service.releaseOrderInventory({
        orderId: idParsed.data,
        rawBody: req.body,
        actorUid: req.firebaseUser!.uid,
        adminBearerToken: req.firebaseRawToken ?? '',
      });
      res.json(result);
    } catch (err) {
      handleFulfilmentError(res, err);
    }
  });

  return router;
}

export const adminFulfilmentRouter = createAdminFulfilmentRouter(defaultCommerceService);
