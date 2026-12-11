import { brandConfig } from './brand.config';
import { homepageConfig } from './homepage.config';
import {
  adminRoutePaths,
  customerRouteBlueprints,
  navigationConfig,
  type RouteBlueprint,
} from './navigation.config';
import { futureIntegrations, policiesConfig, seoConfig } from './policies.config';
import {
  storefrontConfigSchema,
  type HomepageSectionConfig,
  type StorefrontConfig,
} from './storefront.schema';
import {
  paletteSpecimens,
  semanticColorSpecimens,
  themeConfig,
  typographySpecimens,
} from './theme.config';

const rawDefaultConfig: StorefrontConfig = {
  version: '0.4.0-phase-04',
  phaseLabel: 'Phase 04 — Firebase Auth, Firestore & Secure Admin',
  brand: brandConfig,
  theme: themeConfig,
  navigation: navigationConfig,
  homepage: homepageConfig,
  seo: seoConfig,
  policies: policiesConfig,
  integrations: futureIntegrations,
};

/**
 * Validated at module load through Zod to guarantee configuration integrity.
 */
export const defaultStorefrontConfig: StorefrontConfig =
  storefrontConfigSchema.parse(rawDefaultConfig);

export function getOrderedVisibleSections(
  sections: HomepageSectionConfig[],
): HomepageSectionConfig[] {
  return [...sections]
    .filter((section) => section.visible)
    .sort((a, b) => a.order - b.order);
}

export function findCustomerRouteBlueprint(path: string): RouteBlueprint | undefined {
  return customerRouteBlueprints.find((route) => route.path === path);
}

export function formatInrAmount(amountInr: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountInr);
}

export {
  adminRoutePaths,
  customerRouteBlueprints,
  paletteSpecimens,
  semanticColorSpecimens,
  storefrontConfigSchema,
  typographySpecimens,
};
export type { RouteBlueprint, StorefrontConfig };
