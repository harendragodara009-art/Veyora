import { Router, type Request, type Response } from 'express';
import {
  verifyFirebaseToken,
  type TokenVerifierFn,
  createVerifyFirebaseTokenMiddleware,
} from '../middleware/verifyFirebaseToken.ts';
import {
  requireAdminPanelAccess,
  requireStrictAdmin,
} from '../middleware/requireAdmin.ts';
import {
  FIRESTORE_COLLECTION_ARCHITECTURE,
  USER_ROLES,
} from '../../src/types/firestore.ts';

export function createAdminRouter(tokenVerifier?: TokenVerifierFn): Router {
  const router = Router();
  const authMiddleware = tokenVerifier
    ? createVerifyFirebaseTokenMiddleware(tokenVerifier)
    : verifyFirebaseToken;

  /**
   * GET /api/admin/session
   * Verifies the caller's Firebase ID token and returns their server-verified
   * custom claim role and authorization status (safe for any signed-in user to query).
   */
  router.get('/session', authMiddleware, (req: Request, res: Response) => {
    const user = req.firebaseUser!;
    res.json({
      authenticated: true,
      session: user,
    });
  });

  /**
   * GET /api/admin/status
   * Protected endpoint for verified admin/editor/support staff.
   */
  router.get(
    '/status',
    authMiddleware,
    requireAdminPanelAccess,
    (req: Request, res: Response) => {
      res.json({
        status: 'authorized',
        session: req.firebaseUser,
        rbac: {
          supportedRoles: USER_ROLES,
          claimSource: 'Firebase Custom Claims (verified server-side via Firebase Admin SDK)',
          selfElevationBlocked: true,
        },
        firestoreArchitecture: FIRESTORE_COLLECTION_ARCHITECTURE,
      });
    },
  );

  /**
   * GET /api/admin/roles
   * Strict `admin`-only endpoint documenting role capabilities.
   * Role assignment itself MUST happen via a trusted out-of-band Firebase Admin environment.
   */
  router.get(
    '/roles',
    authMiddleware,
    requireStrictAdmin,
    (req: Request, res: Response) => {
      res.json({
        verifiedActorUid: req.firebaseUser?.uid,
        roles: [
          {
            role: 'admin',
            adminPanelAccess: true,
            configWrite: true,
            auditLogRead: true,
            notes: 'Full platform governance and configuration authority.',
          },
          {
            role: 'editor',
            adminPanelAccess: true,
            configWrite: true,
            auditLogRead: false,
            notes: 'Storefront brand, homepage, navigation, and SEO publishing.',
          },
          {
            role: 'support',
            adminPanelAccess: true,
            configWrite: false,
            auditLogRead: false,
            notes: 'Read-only operations view; future order/customer support workflows.',
          },
          {
            role: 'customer',
            adminPanelAccess: false,
            configWrite: false,
            auditLogRead: false,
            notes: 'Default storefront customer role. Denied from all /admin/* endpoints.',
          },
        ],
        provisioningProcedure:
          'Assign roles only from a trusted Firebase Admin environment using scripts/set-admin-claim.mjs.',
      });
    },
  );

  return router;
}

export const adminRouter = createAdminRouter();
