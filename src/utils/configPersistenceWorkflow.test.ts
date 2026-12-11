import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultStorefrontConfig, storefrontConfigSchema, type StorefrontConfig } from '../config';
import {
  mergePublicFirestoreDocsWithDefaults,
  splitConfigToPublicFirestoreDocs,
} from './firestoreConfigCodec';

interface InMemoryPublicConfigStore {
  docs: {
    storefront?: unknown;
    navigation?: unknown;
    seo?: unknown;
  };
  writeCount: number;
  shouldFailWrites: boolean;
}

/**
 * Pure workflow harness mirroring StorefrontConfigContext state transitions:
 * - Never auto-writes defaults when the database is empty
 * - Separates preview draft (`draft`) from committed baseline (`saved`)
 * - Keeps `isDirty: true` and preserves `saved` when a write fails
 * - Reloads saved documents cleanly without overwriting them with defaults
 */
function createPersistenceHarness(store: InMemoryPublicConfigStore) {
  let saved: StorefrontConfig = defaultStorefrontConfig;
  let draft: StorefrontConfig = defaultStorefrontConfig;
  let isDirty = false;
  let source: 'default-fallback' | 'firestore' = 'default-fallback';
  let feedback: { kind: 'success' | 'error'; message: string } | null = null;

  return {
    getState: () => ({ saved, draft, isDirty, source, feedback }),
    load: () => {
      const merged = mergePublicFirestoreDocsWithDefaults(store.docs);
      saved = merged.config;
      draft = merged.config;
      isDirty = false;
      source = merged.loadedDocs.length > 0 ? 'firestore' : 'default-fallback';
      return merged;
    },
    previewEditTagline: (nextTagline: string) => {
      const candidate: StorefrontConfig = {
        ...draft,
        brand: { ...draft.brand, tagline: nextTagline },
        homepage: {
          ...draft.homepage,
          hero: { ...draft.homepage.hero, headline: nextTagline },
        },
      };
      const parsed = storefrontConfigSchema.parse(candidate);
      draft = parsed;
      isDirty = true;
      feedback = null;
    },
    discard: () => {
      draft = saved;
      isDirty = false;
      feedback = null;
    },
    persist: (actorUid: string): { ok: boolean } => {
      const parsed = storefrontConfigSchema.safeParse(draft);
      if (!parsed.success) {
        feedback = { kind: 'error', message: 'Validation failed' };
        return { ok: false };
      }

      if (store.shouldFailWrites) {
        feedback = { kind: 'error', message: 'Firestore write denied: permission-denied' };
        return { ok: false };
      }

      const split = splitConfigToPublicFirestoreDocs(parsed.data, actorUid);
      store.docs.storefront = split.storefront;
      store.docs.navigation = split.navigation;
      store.docs.seo = split.seo;
      store.writeCount += 1;

      saved = parsed.data;
      draft = parsed.data;
      isDirty = false;
      source = 'firestore';
      feedback = { kind: 'success', message: 'Persisted to Firestore' };
      return { ok: true };
    },
  };
}

test('empty database loads Phase 01-03 defaults without auto-writing to Firestore', () => {
  const store: InMemoryPublicConfigStore = { docs: {}, writeCount: 0, shouldFailWrites: false };
  const harness = createPersistenceHarness(store);

  const loaded = harness.load();
  assert.equal(loaded.loadedDocs.length, 0);
  assert.equal(store.writeCount, 0);
  assert.equal(harness.getState().source, 'default-fallback');
  assert.equal(harness.getState().draft.brand.tagline, defaultStorefrontConfig.brand.tagline);
});

test('preview edits stay isolated from saved baseline and discard cleanly', () => {
  const store: InMemoryPublicConfigStore = { docs: {}, writeCount: 0, shouldFailWrites: false };
  const harness = createPersistenceHarness(store);
  harness.load();

  harness.previewEditTagline('Thoughtful Essentials for Modern Homes.');
  assert.equal(harness.getState().isDirty, true);
  assert.equal(harness.getState().draft.brand.tagline, 'Thoughtful Essentials for Modern Homes.');
  assert.equal(harness.getState().saved.brand.tagline, defaultStorefrontConfig.brand.tagline);
  assert.equal(store.writeCount, 0);

  harness.discard();
  assert.equal(harness.getState().isDirty, false);
  assert.equal(harness.getState().draft.brand.tagline, defaultStorefrontConfig.brand.tagline);
  assert.equal(store.writeCount, 0);
});

test('failed Firestore write never claims success, keeps isDirty true, and preserves saved baseline', () => {
  const store: InMemoryPublicConfigStore = { docs: {}, writeCount: 0, shouldFailWrites: true };
  const harness = createPersistenceHarness(store);
  harness.load();

  harness.previewEditTagline('Should Not Silently Succeed.');
  const res = harness.persist('admin_uid_01');

  assert.equal(res.ok, false);
  assert.equal(store.writeCount, 0);
  assert.equal(harness.getState().isDirty, true);
  assert.equal(harness.getState().feedback?.kind, 'error');
  assert.equal(harness.getState().saved.brand.tagline, defaultStorefrontConfig.brand.tagline);
});

test('successful Firestore write updates baseline, omits private admin data, and survives simulated reload', () => {
  const store: InMemoryPublicConfigStore = { docs: {}, writeCount: 0, shouldFailWrites: false };
  const harnessA = createPersistenceHarness(store);
  harnessA.load();

  harnessA.previewEditTagline('Curated Objects for Indian Living.');
  const res = harnessA.persist('admin_uid_01');

  assert.equal(res.ok, true);
  assert.equal(store.writeCount, 1);
  assert.equal(harnessA.getState().isDirty, false);
  assert.equal(harnessA.getState().source, 'firestore');
  assert.equal(harnessA.getState().feedback?.kind, 'success');

  // Verify no private admin settings leaked into persisted public docs
  const serialized = JSON.stringify(store.docs);
  assert.equal(serialized.includes('adminGroups'), false);
  assert.equal(serialized.includes('integrations'), false);
  assert.equal(serialized.includes('envKeys'), false);

  // Simulate full browser reload with a brand-new context reading the persisted store
  const harnessReloaded = createPersistenceHarness(store);
  const reloadResult = harnessReloaded.load();

  assert.deepEqual(reloadResult.loadedDocs, ['storefront', 'navigation', 'seo']);
  assert.equal(harnessReloaded.getState().source, 'firestore');
  assert.equal(harnessReloaded.getState().saved.brand.tagline, 'Curated Objects for Indian Living.');
  assert.equal(harnessReloaded.getState().draft.brand.tagline, 'Curated Objects for Indian Living.');
  // Loading persisted config never triggered a fallback overwrite
  assert.equal(store.writeCount, 1);
});
