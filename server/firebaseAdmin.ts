import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AppletFirebaseConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

let cachedProjectId: string | null = null;

export function resolveServerFirebaseProjectId(): string | null {
  if (cachedProjectId) return cachedProjectId;

  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envProjectId && envProjectId !== 'remixed-project-id') {
    cachedProjectId = envProjectId;
    return cachedProjectId;
  }

  try {
    const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as AppletFirebaseConfigFile;
      if (
        typeof parsed.projectId === 'string' &&
        parsed.projectId.trim().length > 0 &&
        parsed.projectId !== 'remixed-project-id'
      ) {
        cachedProjectId = parsed.projectId.trim();
        return cachedProjectId;
      }
    }
  } catch (err) {
    console.error('Unable to read firebase-applet-config.json on server:', err);
  }

  return null;
}

/**
 * Initializes the Firebase Admin SDK strictly for server-side ID token verification.
 *
 * Security & AI Studio compatibility notes:
 * - Guarded against duplicate app initialization (`getApps().length`).
 * - Uses ONLY `projectId` (no service account JSON or hardcoded secrets).
 * - `verifyIdToken(token)` requires zero IAM roles and verifies RS256 signatures
 *   against Google's public JWKS certificates on both Starter Tier and user-owned projects.
 */
export function getFirebaseAdminApp(): App {
  const projectId = resolveServerFirebaseProjectId();
  if (!projectId) {
    throw new Error(
      'Firebase projectId is not configured on the server. Provision Firebase first.',
    );
  }

  if (getApps().length > 0) {
    return getApp();
  }

  return initializeApp({ projectId });
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const adminApp = getFirebaseAdminApp();
  // Explicitly pass checkRevoked = false (default) so verification uses Google's
  // public signing keys without requiring IAM auth-admin privileges.
  return getAuth(adminApp).verifyIdToken(idToken, false);
}
