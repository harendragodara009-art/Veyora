import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultStorefrontConfig,
  formatInrAmount,
  getOrderedVisibleSections,
  storefrontConfigSchema,
} from './index';

test('defaultStorefrontConfig passes strict Zod schema validation', () => {
  const result = storefrontConfigSchema.safeParse(defaultStorefrontConfig);
  assert.equal(result.success, true);
  assert.equal(defaultStorefrontConfig.brand.name, 'VEYORA');
  assert.equal(defaultStorefrontConfig.brand.tagline, 'Curated for Everyday Living.');
});

test('storefrontConfigSchema rejects malformed hex palette colors', () => {
  const invalidConfig = {
    ...defaultStorefrontConfig,
    theme: {
      ...defaultStorefrontConfig.theme,
      palette: {
        ...defaultStorefrontConfig.theme.palette,
        deepNavy: 'not-a-hex-color',
      },
    },
  };
  const result = storefrontConfigSchema.safeParse(invalidConfig);
  assert.equal(result.success, false);
});

test('getOrderedVisibleSections filters hidden sections and sorts by order', () => {
  const ordered = getOrderedVisibleSections([
    { id: 'design-system', label: 'Design', order: 3, visible: true },
    { id: 'category-pillars', label: 'Pillars', order: 2, visible: false },
    { id: 'editorial-hero', label: 'Hero', order: 1, visible: true },
  ]);
  assert.deepEqual(
    ordered.map((s) => s.id),
    ['editorial-hero', 'design-system'],
  );
});

test('formatInrAmount formats Indian rupees cleanly', () => {
  assert.equal(formatInrAmount(2999), '₹2,999');
});

test('Phase 02 brand assets registry provides all vector logo, favicon, social, banner, and pattern paths', () => {
  const { assets, browserIdentity } = defaultStorefrontConfig.brand;
  assert.equal(assets.primaryLogoLight, '/src/assets/brand/logo/veyora-logo-primary-light.svg');
  assert.equal(assets.primaryLogoDark, '/src/assets/brand/logo/veyora-logo-primary-dark.svg');
  assert.equal(assets.primaryLogoMono, '/src/assets/brand/logo/veyora-logo-primary-mono.svg');
  assert.equal(assets.secondaryLogoLight, '/src/assets/brand/logo/veyora-logo-secondary-light.svg');
  assert.equal(assets.monogramLight, '/src/assets/brand/logo/veyora-monogram-light.svg');
  assert.equal(assets.faviconSvg, '/src/assets/brand/favicon/favicon.svg');
  assert.equal(assets.socialShareImage, '/src/assets/brand/social/veyora-og-default.svg');
  assert.equal(assets.loomPattern, '/src/assets/brand/patterns/veyora-loom-grid.svg');
  assert.equal(browserIdentity.themeColor, '#172B3A');
});

test('storefrontConfigSchema rejects invalid semanticColors and browserIdentity hex values', () => {
  const badSemantic = {
    ...defaultStorefrontConfig,
    theme: {
      ...defaultStorefrontConfig.theme,
      semanticColors: {
        ...defaultStorefrontConfig.theme.semanticColors,
        error: 'crimson',
      },
    },
  };
  assert.equal(storefrontConfigSchema.safeParse(badSemantic).success, false);

  const badBrowserTheme = {
    ...defaultStorefrontConfig,
    brand: {
      ...defaultStorefrontConfig.brand,
      browserIdentity: {
        ...defaultStorefrontConfig.brand.browserIdentity,
        themeColor: '#123',
      },
    },
  };
  assert.equal(storefrontConfigSchema.safeParse(badBrowserTheme).success, false);
});

test('Phase 02 typographyScale defines all 9 required typography tokens', () => {
  const scaleKeys = Object.keys(defaultStorefrontConfig.theme.typographyScale);
  assert.deepEqual(scaleKeys.sort(), [
    'body',
    'button',
    'display',
    'navigation',
    'pageHeading',
    'price',
    'productTitle',
    'sectionHeading',
    'smallLabel',
  ]);
});

test('Phase 03 navigation config provides 5 mega menu categories, honest footer config, and zero fake payment icons', () => {
  const { header, categoryNav, footerColumns, footer } = defaultStorefrontConfig.navigation;
  assert.equal(header.sticky, true);
  assert.equal(header.logoVariant, 'primary');
  assert.deepEqual(
    categoryNav.map((c) => c.label),
    ['Fashion', 'Home & Kitchen', 'Beauty', 'Lifestyle', 'Electronics'],
  );
  assert.deepEqual(
    footerColumns.map((c) => c.heading),
    ['Shop', 'Customer Care', 'About'],
  );
  // Ensure Brand Guidelines is not exposed in public shopping footer columns
  const footerLinks = footerColumns.flatMap((c) => c.links.map((l) => l.to));
  assert.equal(footerLinks.includes('/brand-guidelines'), false);
  // Ensure no payment icons are shown until real payment methods are configured
  assert.equal(footer.showPaymentIcons, false);
  assert.equal(footer.configuredPaymentMethods.length, 0);
});

test('storefrontConfigSchema rejects invalid Phase 03 navigation routes and empty announcement text', () => {
  const invalidAnnouncement = {
    ...defaultStorefrontConfig,
    navigation: {
      ...defaultStorefrontConfig.navigation,
      header: {
        ...defaultStorefrontConfig.navigation.header,
        utilityBar: {
          ...defaultStorefrontConfig.navigation.header.utilityBar,
          announcementText: '',
        },
      },
    },
  };
  assert.equal(storefrontConfigSchema.safeParse(invalidAnnouncement).success, false);

  const invalidCategoryRoute = {
    ...defaultStorefrontConfig,
    navigation: {
      ...defaultStorefrontConfig.navigation,
      categoryNav: [
        {
          ...defaultStorefrontConfig.navigation.categoryNav[0],
          to: 'https://external-site.example.com',
        },
      ],
    },
  };
  assert.equal(storefrontConfigSchema.safeParse(invalidCategoryRoute).success, false);
});


