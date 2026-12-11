import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import rawFirebaseConfig from '../../firebase-applet-config.json';
import { validateFirebaseClientConfig } from './firebaseConfig';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export const firebaseConfigValidation = validateFirebaseClientConfig(rawFirebaseConfig);

if (!firebaseConfigValidation.valid || !firebaseConfigValidation.config) {
  throw new Error(
    `VEYORA Firebase client configuration is invalid: ${firebaseConfigValidation.error ?? 'missing config'}`,
  );
}

export const firebaseConfig = firebaseConfigValidation.config;
export const isGoogleSignInConfigured = firebaseConfigValidation.googleSignInConfigured;

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// CRITICAL: Pass firestoreDatabaseId explicitly so Firestore targets the provisioned database.
export const db: Firestore = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const auth: Auth = getAuth(firebaseApp);

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Configure persistent browser auth state
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('VEYORA Auth persistence setup notice:', err);
  });
}

/**
 * Structured Firestore permission & operational error wrapper.
 * Throws an Error whose message is a JSON-serialized FirestoreErrorInfo payload.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type FirestoreConnectionState = 'checking' | 'connected' | 'offline';

let connectionCheckPromise: Promise<FirestoreConnectionState> | null = null;

/**
 * Startup connectivity check against Firestore using getDocFromServer.
 * Runs at most once per page load to avoid unnecessary Firestore reads.
 */
export function testFirestoreConnection(): Promise<FirestoreConnectionState> {
  if (!connectionCheckPromise) {
    connectionCheckPromise = (async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        return 'connected' as const;
      } catch (error) {
        if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
          return 'offline' as const;
        }
        // A permission-denied or not-found response still proves server reachability.
        return 'connected' as const;
      }
    })();
  }
  return connectionCheckPromise;
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}
