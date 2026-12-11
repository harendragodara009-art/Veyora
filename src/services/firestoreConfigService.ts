import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { defaultStorefrontConfig, type StorefrontConfig } from '../config';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  CONFIG_DOC_IDS,
  FIRESTORE_COLLECTIONS,
  type UserRole,
} from '../types/firestore';
import {
  mergePublicFirestoreDocsWithDefaults,
  splitConfigToPublicFirestoreDocs,
} from '../utils/firestoreConfigCodec';

export interface LoadedStorefrontConfigResult {
  config: StorefrontConfig;
  source: 'firestore' | 'default-fallback';
  loadedDocs: Array<'storefront' | 'navigation' | 'seo'>;
  warnings: string[];
}

/**
 * Loads public storefront configuration from Firestore (`config/storefront`,
 * `config/navigation`, `config/seo`) using one-time reads (no continuous listeners).
 *
 * - Validates incoming Firestore documents via Zod.
 * - Falls back to Phase 01–03 defaults for any missing document without writing
 *   defaults over the database.
 */
export async function loadPublicStorefrontConfig(): Promise<LoadedStorefrontConfigResult> {
  const storefrontRef = doc(db, FIRESTORE_COLLECTIONS.config, CONFIG_DOC_IDS.storefront);
  const navigationRef = doc(db, FIRESTORE_COLLECTIONS.config, CONFIG_DOC_IDS.navigation);
  const seoRef = doc(db, FIRESTORE_COLLECTIONS.config, CONFIG_DOC_IDS.seo);

  let storefrontData: unknown;
  let navigationData: unknown;
  let seoData: unknown;

  try {
    const [storefrontSnap, navigationSnap, seoSnap] = await Promise.all([
      getDoc(storefrontRef),
      getDoc(navigationRef),
      getDoc(seoRef),
    ]);

    storefrontData = storefrontSnap.exists() ? storefrontSnap.data() : undefined;
    navigationData = navigationSnap.exists() ? navigationSnap.data() : undefined;
    seoData = seoSnap.exists() ? seoSnap.data() : undefined;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'config/{storefront,navigation,seo}');
  }

  const merged = mergePublicFirestoreDocsWithDefaults(
    {
      storefront: storefrontData,
      navigation: navigationData,
      seo: seoData,
    },
    defaultStorefrontConfig,
  );

  return {
    config: merged.config,
    source: merged.loadedDocs.length > 0 ? 'firestore' : 'default-fallback',
    loadedDocs: merged.loadedDocs,
    warnings: merged.warnings,
  };
}

export interface PersistStorefrontConfigResult {
  savedConfig: StorefrontConfig;
  savedAtIso: string;
}

/**
 * Persists validated public storefront configuration to Firestore (`config/storefront`,
 * `config/navigation`, `config/seo`) and records an append-only audit log entry.
 *
 * Security flow:
 * 1. Sends the payload to the Express server (`POST /api/config/validate`) with
 *    the caller's Firebase ID token so the server independently verifies the token,
 *    checks `admin`/`editor` custom claims, and validates schema/asset/size rules.
 * 2. Commits the 3 public config documents + audit log atomically via Firestore `writeBatch`,
 *    enforced independently by `firestore.rules`.
 * 3. Only returns success after Firestore confirms the commit.
 */
export async function persistPublicStorefrontConfig(params: {
  config: StorefrontConfig;
  idToken: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<PersistStorefrontConfigResult> {
  const { config, idToken, actorUid, actorRole } = params;

  // Step 1: Server-side token, role, schema, and asset validation boundary
  const validationRes = await fetch('/api/config/validate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(config),
  });

  const validationBody = (await validationRes.json().catch(() => ({}))) as {
    valid?: boolean;
    error?: string;
  };

  if (!validationRes.ok || !validationBody.valid) {
    throw new Error(
      validationBody.error ??
        `Server authorization or validation rejected the configuration write (HTTP ${validationRes.status}).`,
    );
  }

  // Step 2: Build strictly-typed public Firestore payloads
  const splitDocs = splitConfigToPublicFirestoreDocs(config, actorUid);

  const batch = writeBatch(db);

  batch.set(doc(db, FIRESTORE_COLLECTIONS.config, CONFIG_DOC_IDS.storefront), {
    ...splitDocs.storefront,
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, FIRESTORE_COLLECTIONS.config, CONFIG_DOC_IDS.navigation), {
    ...splitDocs.navigation,
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, FIRESTORE_COLLECTIONS.config, CONFIG_DOC_IDS.seo), {
    ...splitDocs.seo,
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });

  if (actorRole === 'admin' || actorRole === 'editor') {
    const auditRef = doc(collection(db, FIRESTORE_COLLECTIONS.adminAuditLogs));
    batch.set(auditRef, {
      actorUid,
      actorRole,
      action: 'config.storefront.persist',
      targetPath: 'config/storefront,config/navigation,config/seo',
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/{storefront,navigation,seo}');
  }

  return {
    savedConfig: config,
    savedAtIso: new Date().toISOString(),
  };
}
