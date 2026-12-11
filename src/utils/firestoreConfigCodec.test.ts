import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultStorefrontConfig } from '../config';
import {
  mergePublicFirestoreDocsWithDefaults,
  splitConfigToPublicFirestoreDocs,
} from './firestoreConfigCodec';

test('splitConfigToPublicFirestoreDocs separates public storefront docs from private adminGroups and integrations', () => {
  const split = splitConfigToPublicFirestoreDocs(defaultStorefrontConfig, 'admin_uid_01');

  assert.equal(split.storefront.brand.name, 'VEYORA');
  assert.equal(split.storefront.updatedBy, 'admin_uid_01');
  assert.equal('integrations' in split.storefront, false);

  assert.equal(split.navigation.categoryNav.length, 5);
  assert.equal('adminGroups' in split.navigation, false);

  assert.equal(split.seo.defaultTitle, defaultStorefrontConfig.seo.defaultTitle);
});

test('splitConfigToPublicFirestoreDocs rejects inline base64 data URIs and unsafe javascript URLs', () => {
  const withBase64 = structuredClone(defaultStorefrontConfig);
  withBase64.brand.assets.socialShareImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';

  assert.throws(
    () => splitConfigToPublicFirestoreDocs(withBase64, 'admin_uid_01'),
    /Inline data URI rejected/i,
  );

  const withJsUrl = structuredClone(defaultStorefrontConfig);
  withJsUrl.seo.socialImage = 'javascript:alert(1)';

  assert.throws(
    () => splitConfigToPublicFirestoreDocs(withJsUrl, 'admin_uid_01'),
    /Unsafe URL protocol rejected/i,
  );
});

test('mergePublicFirestoreDocsWithDefaults preserves defaults when Firestore has no documents', () => {
  const merged = mergePublicFirestoreDocsWithDefaults({});
  assert.equal(merged.loadedDocs.length, 0);
  assert.equal(merged.warnings.length, 0);
  assert.equal(merged.config.brand.name, defaultStorefrontConfig.brand.name);
  assert.equal(merged.config.navigation.adminGroups.length, defaultStorefrontConfig.navigation.adminGroups.length);
});

test('mergePublicFirestoreDocsWithDefaults loads valid saved Firestore config and safely ignores malformed docs', () => {
  const customized = structuredClone(defaultStorefrontConfig);
  customized.brand.tagline = 'Refined Everyday Objects.';
  customized.navigation.header.utilityBar.announcementText = 'VEYORA · Bengaluru Flagship Dispatch';
  const split = splitConfigToPublicFirestoreDocs(customized, 'admin_uid_01');

  const merged = mergePublicFirestoreDocsWithDefaults({
    storefront: split.storefront,
    navigation: split.navigation,
    seo: { invalidField: true },
  });

  assert.deepEqual(merged.loadedDocs, ['storefront', 'navigation']);
  assert.equal(merged.warnings.length, 1);
  assert.equal(merged.config.brand.tagline, 'Refined Everyday Objects.');
  assert.equal(
    merged.config.navigation.header.utilityBar.announcementText,
    'VEYORA · Bengaluru Flagship Dispatch',
  );
  // SEO fell back cleanly to default
  assert.equal(merged.config.seo.defaultTitle, defaultStorefrontConfig.seo.defaultTitle);
});
