import { z } from 'zod';

const hexColorSchema = z
  .string()
  .regex(/^#([0-9A-Fa-f]{6})$/, 'Expected a 6-digit hexadecimal color such as #172B3A');

export const brandAssetsSchema = z.object({
  primaryLogoLight: z.string().min(1),
  primaryLogoDark: z.string().min(1),
  primaryLogoMono: z.string().min(1),
  secondaryLogoLight: z.string().min(1),
  secondaryLogoDark: z.string().min(1),
  secondaryLogoMono: z.string().min(1),
  monogramLight: z.string().min(1),
  monogramDark: z.string().min(1),
  monogramMono: z.string().min(1),
  faviconSvg: z.string().min(1),
  faviconMaskSvg: z.string().min(1),
  manifestPath: z.string().min(1),
  socialShareImage: z.string().min(1),
  socialAvatar: z.string().min(1),
  editorialBannerLight: z.string().min(1),
  editorialBannerDark: z.string().min(1),
  loomPattern: z.string().min(1),
});

export const browserIdentitySchema = z.object({
  title: z.string().min(1).max(120),
  themeColor: hexColorSchema,
  backgroundColor: hexColorSchema,
});

export const brandConfigSchema = z.object({
  name: z.string().min(1, 'Brand name is required').max(60),
  tagline: z.string().min(1, 'Brand tagline is required').max(140),
  positioning: z.string().min(10).max(500),
  country: z.string().min(2),
  currency: z.enum(['INR']),
  currencySymbol: z.string().min(1),
  locale: z.string().min(2),
  logoText: z.string().min(1),
  logoMarkAlt: z.string().min(1),
  faviconPath: z.string().min(1),
  contactEmail: z.string().email(),
  supportHours: z.string().min(1),
  registeredCity: z.string().min(1),
  assets: brandAssetsSchema,
  browserIdentity: browserIdentitySchema,
});

export const themePaletteSchema = z.object({
  deepNavy: hexColorSchema,
  warmIvory: hexColorSchema,
  champagne: hexColorSchema,
  forestGreen: hexColorSchema,
  white: hexColorSchema,
  primaryText: hexColorSchema,
  secondaryText: hexColorSchema,
  hairlineBorder: hexColorSchema,
});

export const semanticColorsSchema = z.object({
  background: hexColorSchema,
  surface: hexColorSchema,
  surfaceMuted: hexColorSchema,
  primaryText: hexColorSchema,
  secondaryText: hexColorSchema,
  primaryAction: hexColorSchema,
  primaryActionHover: hexColorSchema,
  secondaryAction: hexColorSchema,
  secondaryActionHover: hexColorSchema,
  borderSubtle: hexColorSchema,
  borderStrong: hexColorSchema,
  success: hexColorSchema,
  successSurface: hexColorSchema,
  warning: hexColorSchema,
  warningSurface: hexColorSchema,
  error: hexColorSchema,
  errorSurface: hexColorSchema,
  disabledSurface: hexColorSchema,
  disabledText: hexColorSchema,
});

export const typographyRoleTokenSchema = z.object({
  fontFamily: z.enum(['display', 'sans', 'mono']),
  fontSize: z.string().min(1),
  fontWeight: z.number().int().min(300).max(800),
  lineHeight: z.string().min(1),
  letterSpacing: z.string().min(1),
  className: z.string().min(1),
});

export const typographyScaleSchema = z.object({
  display: typographyRoleTokenSchema,
  pageHeading: typographyRoleTokenSchema,
  sectionHeading: typographyRoleTokenSchema,
  productTitle: typographyRoleTokenSchema,
  body: typographyRoleTokenSchema,
  smallLabel: typographyRoleTokenSchema,
  navigation: typographyRoleTokenSchema,
  price: typographyRoleTokenSchema,
  button: typographyRoleTokenSchema,
});

export const themeConfigSchema = z.object({
  palette: themePaletteSchema,
  semanticColors: semanticColorsSchema,
  typography: z.object({
    displayFont: z.string().min(1),
    bodyFont: z.string().min(1),
    monoFont: z.string().min(1),
  }),
  typographyScale: typographyScaleSchema,
  buttons: z.object({
    borderRadius: z.enum(['0px', '2px', '4px']),
    defaultVariant: z.enum(['primary', 'outline', 'forest']),
  }),
  layout: z.object({
    maxContainerWidthPx: z.number().int().min(1024).max(1600),
    gridGapPx: z.number().int().min(16).max(48),
  }),
});

export const navigationItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(36),
  to: z.string().startsWith('/'),
  visible: z.boolean(),
});

export const utilityBarConfigSchema = z.object({
  visible: z.boolean(),
  announcementText: z.string().min(1).max(160),
  infoLinks: z.array(navigationItemSchema).max(4),
});

export const headerConfigSchema = z.object({
  sticky: z.boolean(),
  logoVariant: z.enum(['primary', 'secondary']),
  utilityBar: utilityBarConfigSchema,
});

export const megaMenuColumnSchema = z.object({
  id: z.string().min(1),
  heading: z.string().min(1).max(40),
  links: z.array(navigationItemSchema).min(1),
});

export const megaMenuVisualSchema = z.object({
  imagePath: z.string().min(1),
  imageAlt: z.string().min(1),
  caption: z.string().min(1).max(120),
  ctaLabel: z.string().min(1).max(36),
  ctaTo: z.string().startsWith('/'),
});

export const categoryNavItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1).max(28),
  to: z.string().startsWith('/'),
  visible: z.boolean(),
  editorialNote: z.string().min(10).max(200),
  columns: z.array(megaMenuColumnSchema).min(1).max(4),
  featuredVisual: megaMenuVisualSchema.optional(),
});

export const socialLinkPlaceholderSchema = z.object({
  id: z.string().min(1),
  platform: z.string().min(1).max(28),
  handle: z.string().min(1).max(48),
  to: z.string().startsWith('/'),
  visible: z.boolean(),
});

export const footerColumnSchema = z.object({
  id: z.string().min(1),
  heading: z.string().min(1),
  links: z.array(navigationItemSchema),
});

export const footerConfigSchema = z.object({
  showNewsletter: z.boolean(),
  newsletterHeading: z.string().min(1).max(80),
  newsletterDescription: z.string().min(10).max(220),
  newsletterStatusNotice: z.string().min(10).max(220),
  regionLabel: z.string().min(1).max(60),
  showPaymentIcons: z.boolean(),
  configuredPaymentMethods: z.array(z.string().min(1)),
  socialLinks: z.array(socialLinkPlaceholderSchema),
  legalLinks: z.array(navigationItemSchema),
});

export const mobileNavConfigSchema = z.object({
  visible: z.boolean(),
  showUtilityLinks: z.boolean(),
});

export const navigationConfigSchema = z.object({
  header: headerConfigSchema,
  primaryCustomerNav: z.array(navigationItemSchema).min(1).max(6),
  categoryNav: z.array(categoryNavItemSchema).min(1).max(8),
  mobileNav: mobileNavConfigSchema,
  footerColumns: z.array(footerColumnSchema).min(1),
  footer: footerConfigSchema,
  adminGroups: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      items: z.array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          to: z
            .string()
            .refine(
              (val) => val.startsWith('/admin') || val === '/brand-guidelines',
              'Admin nav links must point to /admin/* or /brand-guidelines',
            ),
          description: z.string().min(1),
          phaseTarget: z.string().min(1),
        }),
      ),
    }),
  ),
});

export const homepageSectionSchema = z.object({
  id: z.enum([
    'editorial-hero',
    'category-pillars',
    'design-system',
    'architecture-blueprint',
  ]),
  label: z.string().min(1),
  order: z.number().int().min(1),
  visible: z.boolean(),
});

export const categoryPillarSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  launchStage: z.string().min(1),
  summary: z.string().min(10),
  subcategories: z.array(z.string().min(1)).min(1),
  imagePath: z.string().optional(),
  imageAlt: z.string().optional(),
});

export const homepageConfigSchema = z.object({
  sections: z.array(homepageSectionSchema).min(1),
  hero: z.object({
    kicker: z.string().min(1),
    headline: z.string().min(5),
    description: z.string().min(10),
    primaryCtaLabel: z.string().min(1),
    primaryCtaTo: z.string().startsWith('/'),
    secondaryCtaLabel: z.string().min(1),
    secondaryCtaTo: z.string().startsWith('/'),
    imagePath: z.string().min(1),
    imageAlt: z.string().min(1),
  }),
  pillarsHeading: z.string().min(1),
  pillarsSubheading: z.string().min(1),
  pillars: z.array(categoryPillarSchema).min(1),
});

export const seoConfigSchema = z.object({
  defaultTitle: z.string().min(1),
  titleTemplate: z.string().min(1),
  defaultDescription: z.string().min(10).max(200),
  openGraphLocale: z.string().min(2),
  socialImage: z.string().min(1),
  robotsPolicy: z.string().min(1),
});

export const policiesConfigSchema = z.object({
  shipping: z.object({
    serviceableRegions: z.string().min(1),
    dispatchWindowNote: z.string().min(1),
    freeShippingThresholdInr: z.number().nonnegative(),
  }),
  returns: z.object({
    returnWindowDays: z.number().int().min(0).max(90),
    policySummary: z.string().min(10),
  }),
  checkout: z.object({
    currency: z.enum(['INR']),
    gstInclusivePricing: z.boolean(),
    supportedPaymentMethods: z.array(z.string().min(1)).min(1),
    guestCheckoutPlanned: z.boolean(),
  }),
  promotions: z.object({
    couponsEnabledInFuturePhase: z.boolean(),
    stackingPolicy: z.string().min(1),
  }),
  notifications: z.object({
    channelsPlanned: z.array(z.enum(['email', 'sms', 'whatsapp'])),
    senderIdentity: z.string().min(1),
  }),
});

export const futureIntegrationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  targetPhase: z.string().min(1),
  status: z.enum(['planned', 'foundation-ready']),
  envKeys: z.array(z.string()),
  purpose: z.string().min(10),
});

export const storefrontConfigSchema = z.object({
  version: z.string().min(1),
  phaseLabel: z.string().min(1),
  brand: brandConfigSchema,
  theme: themeConfigSchema,
  navigation: navigationConfigSchema,
  homepage: homepageConfigSchema,
  seo: seoConfigSchema,
  policies: policiesConfigSchema,
  integrations: z.array(futureIntegrationSchema),
});

export type BrandAssets = z.infer<typeof brandAssetsSchema>;
export type BrowserIdentity = z.infer<typeof browserIdentitySchema>;
export type BrandConfig = z.infer<typeof brandConfigSchema>;
export type SemanticColors = z.infer<typeof semanticColorsSchema>;
export type TypographyScale = z.infer<typeof typographyScaleSchema>;
export type ThemeConfig = z.infer<typeof themeConfigSchema>;
export type NavigationItem = z.infer<typeof navigationItemSchema>;
export type HeaderConfig = z.infer<typeof headerConfigSchema>;
export type CategoryNavItem = z.infer<typeof categoryNavItemSchema>;
export type FooterConfig = z.infer<typeof footerConfigSchema>;
export type NavigationConfig = z.infer<typeof navigationConfigSchema>;
export type HomepageSectionConfig = z.infer<typeof homepageSectionSchema>;
export type CategoryPillar = z.infer<typeof categoryPillarSchema>;
export type HomepageConfig = z.infer<typeof homepageConfigSchema>;
export type SeoConfig = z.infer<typeof seoConfigSchema>;
export type PoliciesConfig = z.infer<typeof policiesConfigSchema>;
export type FutureIntegration = z.infer<typeof futureIntegrationSchema>;
export type StorefrontConfig = z.infer<typeof storefrontConfigSchema>;
