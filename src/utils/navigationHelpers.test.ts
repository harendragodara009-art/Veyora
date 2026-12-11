import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultStorefrontConfig } from '../config';
import {
  buildSearchRoute,
  filterTaxonomyMatches,
  findCategoryBySlug,
  parseSearchQueryParam,
} from './navigationHelpers';

test('buildSearchRoute trims, normalizes spaces, and safely URL-encodes queries', () => {
  assert.equal(buildSearchRoute('   '), '/search');
  assert.equal(buildSearchRoute('  handloom   linen & silk '), '/search?q=handloom+linen+%26+silk');
  const longQuery = 'a'.repeat(200);
  const built = buildSearchRoute(longQuery);
  assert.equal(parseSearchQueryParam(built.replace('/search', '')).length, 120);
});

test('parseSearchQueryParam decodes and normalizes q safely', () => {
  assert.equal(parseSearchQueryParam('?q=Kitchen+Essentials'), 'Kitchen Essentials');
  assert.equal(parseSearchQueryParam('?other=1'), '');
  assert.equal(parseSearchQueryParam(''), '');
});

test('findCategoryBySlug resolves top-level categories and nested mega menu subcategories', () => {
  const categories = defaultStorefrontConfig.navigation.categoryNav;

  const topFashion = findCategoryBySlug(categories, 'fashion');
  assert.equal(topFashion?.category.label, 'Fashion');
  assert.equal(topFashion?.subcategory, undefined);

  const subAudio = findCategoryBySlug(categories, 'electronics-audio');
  assert.equal(subAudio?.category.label, 'Electronics');
  assert.equal(subAudio?.subcategory?.label, 'Audio');

  const subKitchen = findCategoryBySlug(categories, 'kitchen-essentials');
  assert.equal(subKitchen?.category.label, 'Home & Kitchen');
  assert.equal(subKitchen?.subcategory?.label, 'Kitchen Essentials');

  assert.equal(findCategoryBySlug(categories, 'nonexistent-slug'), undefined);
});

test('filterTaxonomyMatches returns matching navigation categories without fabricating products', () => {
  const categories = defaultStorefrontConfig.navigation.categoryNav;
  const skincareMatches = filterTaxonomyMatches(categories, 'skincare');
  assert.ok(skincareMatches.some((m) => m.label === 'Skincare' && m.to === '/category/beauty-skincare'));

  const emptyMatches = filterTaxonomyMatches(categories, '   ');
  assert.equal(emptyMatches.length, 0);
});
