import type { NextFunction, Request, Response } from 'express';
import { verifyFirebaseIdToken } from '../firebaseAdmin.ts';
import {
  canAccessAdminPanel,
  canWriteStorefrontConfig,
  isVerifiedEmailClaim,
  resolveRoleFromClaims,
  type FirebaseClaimsLike,
} from '../../src/utils/authz.ts';
import type { VerifiedAdminSession } from '../../src/types/firestore.ts';

export interface DecodedTokenMinimal extends FirebaseClaimsLike {
  uid: string;
  email?: string;
  name?: string;
  email_verified?: boolean;
}

export type TokenVerifierFn = (token: string) => Promise<DecodedTokenMinimal>;

declare global {
  namespace Express {
    interface Request {
      firebaseUser?: VerifiedAdminSession;
      firebaseRawToken?: string;
    }
  }
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') {
    return null;
  }
  const match = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/i.exec(
    authorizationHeader.trim(),
  );
  return match ? match[1] : null;
}

export function createVerifyFirebaseTokenMiddleware(
  verifier: TokenVerifierFn = verifyFirebaseIdToken,
) {
  return async function verifyFirebaseToken(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({
        error: 'Authentication required. Provide a valid Authorization: Bearer <Firebase ID Token> header.',
        code: 'auth/missing-token',
      });
      return;
    }

    try {
      const decoded = await verifier(token);
      if (!decoded || typeof decoded.uid !== 'string' || decoded.uid.trim().length === 0) {
        res.status(401).json({
          error: 'Invalid authentication token subject.',
          code: 'auth/invalid-token',
        });
        return;
      }

      const role = resolveRoleFromClaims(decoded);
      const emailVerified = isVerifiedEmailClaim(decoded);

      req.firebaseRawToken = token;
      req.firebaseUser = {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : null,
        emailVerified,
        displayName: typeof decoded.name === 'string' ? decoded.name : null,
        role,
        isAdmin: role === 'admin' && emailVerified,
        canAccessAdmin: canAccessAdminPanel(role, emailVerified),
        canWriteConfig: canWriteStorefrontConfig(role, emailVerified),
        claimsSource: 'firebase-custom-claims',
      };

      next();
    } catch {
      res.status(401).json({
        error: 'Firebase ID token verification failed or token has expired.',
        code: 'auth/invalid-token',
      });
    }
  };
}

export const verifyFirebaseToken = createVerifyFirebaseTokenMiddleware();
