import {
  defaultStorefrontConfig,
  storefrontConfigSchema,
  type StorefrontConfig,
} from '../config';
import {
  navigationPublicConfigDocSchema,
  seoPublicConfigDocSchema,
  storefrontPublicConfigDocSchema,
  type NavigationPublicConfigDoc,
  type SeoPublicConfigDoc,
  type StorefrontPublicConfigDoc,
} from '../types/firestore';

export const MAX_CONFIG_DOC_BYTES = 900_000;

export interface SplitPublicConfigDocs {
  storefront: StorefrontPublicConfigDoc;
  navigation: NavigationPublicConfigDoc;
  seo: SeoPublicConfigDoc;
}

/**
 * Recursively ensures no inline base64 binary blobs (`data:image/...`) or unsafe
 * script URLs (`javascript:`) are written into Firestore config documents.
 */
export function assertSafeConfigAssetReferences(value: unknown, path = 'root'): void {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower.startsWith('data:')) {
      throw new Error(
        `Inline data URI rejected at ${path}. Store asset URLs or relative paths in Firestore, never binary blobs.`,
      );
    }
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
      throw new Error(`Unsafe URL protocol rejected at ${path}.`);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => assertSafeConfigAssetReferences(item, `${path}[${index}]`));
    return;
  }

  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      assertSafeConfigAssetReferences(nested, `${path}.${key}`);
    }
  }
}

export function estimateUtf8Bytes(value: unknown): number {
  const json = JSON.stringify(value);
  return new TextEncoder().encode(json).length;
}

/**
 * Splits a validated StorefrontConfig into the 3 public Firestore documents:
 * - `config/storefront`
 * - `config/navigation`
 * - `config/seo`
 *
 * Strictly excludes private/internal fields (`navigation.adminGroups`, `integrations`).
 */
export function splitConfigToPublicFirestoreDocs(
  config: StorefrontConfig,
  updatedByUid?: string,
): SplitPublicConfigDocs {
  const validated = storefrontConfigSchema.parse(config);

  const storefrontDoc: StorefrontPublicConfigDoc = storefrontPublicConfigDocSchema.parse({
    schemaVersion: validated.version,
    phaseLabel: validated.phaseLabel,
    brand: validated.brand,
    theme: validated.theme,
    homepage: validated.homepage,
    policies: validated.policies,
    ...(updatedByUid ? { updatedBy: updatedByUid } : {}),
  });

  const navigationDoc: NavigationPublicConfigDoc = navigationPublicConfigDocSchema.parse({
    schemaVersion: validated.version,
    header: validated.navigation.header,
    primaryCustomerNav: validated.navigation.primaryCustomerNav,
    categoryNav: validated.navigation.categoryNav,
    mobileNav: validated.navigation.mobileNav,
    footerColumns: validated.navigation.footerColumns,
    footer: validated.navigation.footer,
    ...(updatedByUid ? { updatedBy: updatedByUid } : {}),
  });

  const seoDoc: SeoPublicConfigDoc = seoPublicConfigDocSchema.parse({
    schemaVersion: validated.version,
    ...validated.seo,
    ...(updatedByUid ? { updatedBy: updatedByUid } : {}),
  });

  assertSafeConfigAssetReferences(storefrontDoc, 'config/storefront');
  assertSafeConfigAssetReferences(navigationDoc, 'config/navigation');
  assertSafeConfigAssetReferences(seoDoc, 'config/seo');

  for (const [name, payload] of Object.entries({
    storefront: storefrontDoc,
    navigation: navigationDoc,
    seo: seoDoc,
  })) {
    if (estimateUtf8Bytes(payload) > MAX_CONFIG_DOC_BYTES) {
      throw new Error(`config/${name} exceeds the safe Firestore document size cap.`);
    }
  }

  return {
    storefront: storefrontDoc,
    navigation: navigationDoc,
    seo: seoDoc,
  };
}

export interface MergePublicFirestoreDocsResult {
  config: StorefrontConfig;
  loadedDocs: Array<'storefront' | 'navigation' | 'seo'>;
  warnings: string[];
}

/**
 * Validates incoming Firestore public config documents (`config/storefront`,
 * `config/navigation`, `config/seo`) with Zod and merges any present valid documents
 * on top of `defaultStorefrontConfig`.
 *
 * Preserves Phase 01–03 defaults as a fallback whenever Firestore has no saved
 * document, without ever writing defaults back over the database.
 */
export function mergePublicFirestoreDocsWithDefaults(
  rawDocs: {
    storefront?: unknown;
    navigation?: unknown;
    seo?: unknown;
  },
  fallback: StorefrontConfig = defaultStorefrontConfig,
): MergePublicFirestoreDocsResult {
  const loadedDocs: Array<'storefront' | 'navigation' | 'seo'> = [];
  const warnings: string[] = [];

  let nextConfig: StorefrontConfig = {
    ...fallback,
    navigation: {
      ...fallback.navigation,
    },
  };

  if (rawDocs.storefront !== undefined && rawDocs.storefront !== null) {
    const parsed = storefrontPublicConfigDocSchema.safeParse(rawDocs.storefront);
    if (parsed.success) {
      nextConfig = {
        ...nextConfig,
        version: parsed.data.schemaVersion,
        phaseLabel: parsed.data.phaseLabel,
        brand: parsed.data.brand,
        theme: parsed.data.theme,
        homepage: parsed.data.homepage,
        policies: parsed.data.policies,
      };
      loadedDocs.push('storefront');
    } else {
      warnings.push(
        `Firestore config/storefront failed schema validation (${parsed.error.issues[0]?.message ?? 'invalid structure'}); using Phase 01–03 defaults.`,
      );
    }
  }

  if (rawDocs.navigation !== undefined && rawDocs.navigation !== null) {
    const parsed = navigationPublicConfigDocSchema.safeParse(rawDocs.navigation);
    if (parsed.success) {
      nextConfig = {
        ...nextConfig,
        navigation: {
          ...nextConfig.navigation,
          header: parsed.data.header,
          primaryCustomerNav: parsed.data.primaryCustomerNav,
          categoryNav: parsed.data.categoryNav,
          mobileNav: parsed.data.mobileNav,
          footerColumns: parsed.data.footerColumns,
          footer: parsed.data.footer,
          // Keep internal admin sidebar route registry from code defaults
          adminGroups: fallback.navigation.adminGroups,
        },
      };
      loadedDocs.push('navigation');
    } else {
      warnings.push(
        `Firestore config/navigation failed schema validation (${parsed.error.issues[0]?.message ?? 'invalid structure'}); using Phase 01–03 defaults.`,
      );
    }
  }

  if (rawDocs.seo !== undefined && rawDocs.seo !== null) {
    const parsed = seoPublicConfigDocSchema.safeParse(rawDocs.seo);
    if (parsed.success) {
      const { schemaVersion: _v, updatedBy: _u, ...seoFields } = parsed.data;
      nextConfig = {
        ...nextConfig,
        seo: seoFields,
      };
      loadedDocs.push('seo');
    } else {
      warnings.push(
        `Firestore config/seo failed schema validation (${parsed.error.issues[0]?.message ?? 'invalid structure'}); using Phase 01–03 defaults.`,
      );
    }
  }

  const finalParsed = storefrontConfigSchema.safeParse(nextConfig);
  if (!finalParsed.success) {
    warnings.push(
      `Merged configuration failed storefrontConfigSchema (${finalParsed.error.issues[0]?.message ?? 'invalid'}); reverting safely to defaults.`,
    );
    return {
      config: fallback,
      loadedDocs: [],
      warnings,
    };
  }

  return {
    config: finalParsed.data,
    loadedDocs,
    warnings,
  };
}
