import { Router, type Request, type Response } from 'express';
import {
  createVerifyFirebaseTokenMiddleware,
  verifyFirebaseToken,
  type TokenVerifierFn,
} from '../middleware/verifyFirebaseToken.ts';
import { requireConfigWriter } from '../middleware/requireAdmin.ts';
import { defaultStorefrontConfig } from '../../src/config/index.ts';
import {
  estimateUtf8Bytes,
  splitConfigToPublicFirestoreDocs,
} from '../../src/utils/firestoreConfigCodec.ts';

export function createConfigRouter(tokenVerifier?: TokenVerifierFn): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  /**
   * GET /api/config/public
   * Returns only the public rendering baseline (never private admin sidebar routes or secrets).
   */
  router.get('/public', (_req: Request, res: Response) => {
    const publicDocs = splitConfigToPublicFirestoreDocs(defaultStorefrontConfig);
    res.json({
      source: 'phase-01-03-validated-default',
      documents: publicDocs,
    });
  });

  /**
   * POST /api/config/validate
   * Server-side RBAC + Zod + asset-reference + size validation gate for storefront config writes.
   * Rejects unauthenticated callers (401), non-admin/editor callers (403), and invalid payloads (400).
   */
  router.post(
    '/validate',
    authMiddleware,
    requireConfigWriter,
    (req: Request, res: Response) => {
      try {
        const actorUid = req.firebaseUser!.uid;
        const docs = splitConfigToPublicFirestoreDocs(req.body, actorUid);

        res.json({
          valid: true,
          validatedByUid: actorUid,
          actorRole: req.firebaseUser!.role,
          documents: docs,
          sizesInBytes: {
            storefront: estimateUtf8Bytes(docs.storefront),
            navigation: estimateUtf8Bytes(docs.navigation),
            seo: estimateUtf8Bytes(docs.seo),
          },
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Storefront configuration payload failed validation.';
        res.status(400).json({
          valid: false,
          error: message,
        });
      }
    },
  );

  return router;
}

export const configRouter = createConfigRouter();
