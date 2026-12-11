import type { ThemeConfig } from './storefront.schema';

export const themeConfig: ThemeConfig = {
  palette: {
    deepNavy: '#172B3A',
    warmIvory: '#F6F4EF',
    champagne: '#B89563',
    forestGreen: '#263D32',
    white: '#FFFFFF',
    primaryText: '#202326',
    secondaryText: '#777777',
    hairlineBorder: '#E2DDD3',
  },
  semanticColors: {
    background: '#F6F4EF',
    surface: '#FFFFFF',
    surfaceMuted: '#EDE9E0',
    primaryText: '#202326',
    secondaryText: '#5B6066',
    primaryAction: '#172B3A',
    primaryActionHover: '#10202C',
    secondaryAction: '#263D32',
    secondaryActionHover: '#1C2F26',
    borderSubtle: '#E2DDD3',
    borderStrong: '#CCC4B6',
    success: '#263D32',
    successSurface: '#EDF2EF',
    warning: '#8F6526',
    warningSurface: '#FBF6EC',
    error: '#8C2D2D',
    errorSurface: '#F9EFEF',
    disabledSurface: '#EBE7DF',
    disabledText: '#8C8982',
  },
  typography: {
    displayFont: 'Cormorant Garamond',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'IBM Plex Mono',
  },
  typographyScale: {
    display: {
      fontFamily: 'display',
      fontSize: 'clamp(2.5rem, 4.5vw, 4rem)',
      fontWeight: 500,
      lineHeight: '1.06',
      letterSpacing: '-0.02em',
      className: 'type-display',
    },
    pageHeading: {
      fontFamily: 'display',
      fontSize: 'clamp(2rem, 3.2vw, 3rem)',
      fontWeight: 500,
      lineHeight: '1.12',
      letterSpacing: '-0.015em',
      className: 'type-page-heading',
    },
    sectionHeading: {
      fontFamily: 'display',
      fontSize: 'clamp(1.625rem, 2.4vw, 2.25rem)',
      fontWeight: 500,
      lineHeight: '1.18',
      letterSpacing: '-0.01em',
      className: 'type-section-heading',
    },
    productTitle: {
      fontFamily: 'sans',
      fontSize: '1rem (16px)',
      fontWeight: 600,
      lineHeight: '1.40',
      letterSpacing: '-0.005em',
      className: 'type-product-title',
    },
    body: {
      fontFamily: 'sans',
      fontSize: '0.9375rem–1rem (15–16px)',
      fontWeight: 400,
      lineHeight: '1.65',
      letterSpacing: '0em',
      className: 'type-body',
    },
    smallLabel: {
      fontFamily: 'sans',
      fontSize: '0.75rem (12px)',
      fontWeight: 500,
      lineHeight: '1.40',
      letterSpacing: '0.04em',
      className: 'type-small-label',
    },
    navigation: {
      fontFamily: 'sans',
      fontSize: '0.875rem (14px)',
      fontWeight: 500,
      lineHeight: '1.20',
      letterSpacing: '0em',
      className: 'type-nav',
    },
    price: {
      fontFamily: 'mono',
      fontSize: '0.9375rem (15px)',
      fontWeight: 500,
      lineHeight: '1.30',
      letterSpacing: '0em',
      className: 'type-price',
    },
    button: {
      fontFamily: 'sans',
      fontSize: '0.875rem (14px)',
      fontWeight: 500,
      lineHeight: '1.20',
      letterSpacing: '0.01em',
      className: 'type-button',
    },
  },
  buttons: {
    borderRadius: '2px',
    defaultVariant: 'primary',
  },
  layout: {
    maxContainerWidthPx: 1280,
    gridGapPx: 32,
  },
};

export interface PaletteSpecimen {
  tokenName: string;
  cssVariable: string;
  hex: string;
  role: string;
  surfaceUsage: string;
}

export const paletteSpecimens: PaletteSpecimen[] = [
  {
    tokenName: 'Deep Navy',
    cssVariable: '--color-veyora-navy',
    hex: '#172B3A',
    role: 'Primary brand anchor & high-intent CTA',
    surfaceUsage: 'Primary actions, admin sidebar, footer anchor',
  },
  {
    tokenName: 'Warm Ivory',
    cssVariable: '--color-veyora-ivory',
    hex: '#F6F4EF',
    role: 'Dominant editorial canvas (60%)',
    surfaceUsage: 'Page canvas, lookbook framing, quiet whitespace',
  },
  {
    tokenName: 'Champagne',
    cssVariable: '--color-veyora-champagne',
    hex: '#B89563',
    role: 'Measured brass accent',
    surfaceUsage: 'Hairline rules, monogram accent, architectural framing',
  },
  {
    tokenName: 'Forest Green',
    cssVariable: '--color-veyora-forest',
    hex: '#263D32',
    role: 'Secondary natural depth & positive state',
    surfaceUsage: 'Secondary actions, verified states, botanical accents',
  },
  {
    tokenName: 'Pure White',
    cssVariable: '--color-veyora-white',
    hex: '#FFFFFF',
    role: 'Elevated structural surface (30%)',
    surfaceUsage: 'Header bar, form panels, specification sheets',
  },
  {
    tokenName: 'Primary Ink',
    cssVariable: '--color-veyora-ink',
    hex: '#202326',
    role: 'Primary body & heading copy',
    surfaceUsage: 'Headlines, product nomenclature, body prose',
  },
  {
    tokenName: 'Secondary Muted',
    cssVariable: '--color-veyora-muted',
    hex: '#777777',
    role: 'Quiet metadata & captions',
    surfaceUsage: 'Placeholders, subtle captions (paired with #5B6066 on ivory)',
  },
  {
    tokenName: 'Hairline Border',
    cssVariable: '--color-veyora-border',
    hex: '#E2DDD3',
    role: 'Architectural division lines',
    surfaceUsage: 'Section dividers, single-elevation panel borders',
  },
];

export interface SemanticColorSpecimen {
  semanticRole: string;
  cssVariable: string;
  hex: string;
  surfaceHex?: string;
  contrastNote: string;
  usage: string;
}

export const semanticColorSpecimens: SemanticColorSpecimen[] = [
  {
    semanticRole: 'Background',
    cssVariable: '--veyora-bg',
    hex: '#F6F4EF',
    contrastNote: 'Base light editorial field',
    usage: 'Default page canvas across storefront and admin.',
  },
  {
    semanticRole: 'Surface',
    cssVariable: '--veyora-surface',
    hex: '#FFFFFF',
    contrastNote: 'Subtle lift over Warm Ivory',
    usage: 'Header bar, forms, specification panels, drawers.',
  },
  {
    semanticRole: 'Primary Text',
    cssVariable: '--veyora-text-primary',
    hex: '#202326',
    contrastNote: '14.5:1 on Warm Ivory (AAA)',
    usage: 'Headings, body paragraphs, primary data labels.',
  },
  {
    semanticRole: 'Secondary Text',
    cssVariable: '--veyora-text-secondary-accessible',
    hex: '#5B6066',
    contrastNote: '5.9:1 on Warm Ivory (AA)',
    usage: 'Supporting descriptions, route metadata, captions.',
  },
  {
    semanticRole: 'Primary Action',
    cssVariable: '--veyora-action-primary',
    hex: '#172B3A',
    contrastNote: '14.4:1 with White label (AAA)',
    usage: 'Primary CTAs, active tabs, focused indicators.',
  },
  {
    semanticRole: 'Secondary Action',
    cssVariable: '--veyora-action-secondary',
    hex: '#263D32',
    contrastNote: '11.9:1 with White label (AAA)',
    usage: 'Secondary positive actions, editorial deep accents.',
  },
  {
    semanticRole: 'Borders',
    cssVariable: '--veyora-border-hairline',
    hex: '#E2DDD3',
    contrastNote: 'Paired with #CCC4B6 for form inputs',
    usage: 'Hairline dividers and single-elevation cards.',
  },
  {
    semanticRole: 'Success',
    cssVariable: '--veyora-success',
    hex: '#263D32',
    surfaceHex: '#EDF2EF',
    contrastNote: '10.6:1 on Success Surface',
    usage: 'Validation confirmation, verified shipment milestones.',
  },
  {
    semanticRole: 'Warning',
    cssVariable: '--veyora-warning',
    hex: '#8F6526',
    surfaceHex: '#FBF6EC',
    contrastNote: '4.9:1 on Warning Surface',
    usage: 'Low stock notices, non-blocking configuration advisories.',
  },
  {
    semanticRole: 'Error',
    cssVariable: '--veyora-error',
    hex: '#8C2D2D',
    surfaceHex: '#F9EFEF',
    contrastNote: '7.1:1 on Error Surface',
    usage: 'Zod validation failures, payment or API errors.',
  },
  {
    semanticRole: 'Disabled',
    cssVariable: '--veyora-disabled-text',
    hex: '#8C8982',
    surfaceHex: '#EBE7DF',
    contrastNote: 'Clearly differentiated inactive state',
    usage: 'Unavailable actions, boundary controls, locked inputs.',
  },
];

export interface TypographySpecimen {
  role: string;
  tokenKey: keyof ThemeConfig['typographyScale'];
  familyLabel: string;
  spec: string;
  sample: string;
  className: string;
}

export const typographySpecimens: TypographySpecimen[] = [
  {
    role: 'Display Heading',
    tokenKey: 'display',
    familyLabel: 'Cormorant Garamond',
    spec: 'clamp(2.5rem, 4.5vw, 4rem) · 500 · 1.06',
    sample: 'Curated for Everyday Living.',
    className: 'type-display text-[#172B3A]',
  },
  {
    role: 'Page Heading',
    tokenKey: 'pageHeading',
    familyLabel: 'Cormorant Garamond',
    spec: 'clamp(2rem, 3.2vw, 3rem) · 500 · 1.12',
    sample: 'Contemporary Indian Tailoring',
    className: 'type-page-heading text-[#172B3A]',
  },
  {
    role: 'Section Heading',
    tokenKey: 'sectionHeading',
    familyLabel: 'Cormorant Garamond',
    spec: 'clamp(1.625rem, 2.4vw, 2.25rem) · 500 · 1.18',
    sample: 'Material & Craft Specifications',
    className: 'type-section-heading text-[#172B3A]',
  },
  {
    role: 'Product Title',
    tokenKey: 'productTitle',
    familyLabel: 'Plus Jakarta Sans',
    spec: '16px · 600 · 1.40',
    sample: 'Handloom Mulberry & Khadi Structured Overcoat',
    className: 'type-product-title text-[#202326]',
  },
  {
    role: 'Body Prose',
    tokenKey: 'body',
    familyLabel: 'Plus Jakarta Sans',
    spec: '15–16px · 400 · 1.65',
    sample:
      'Woven in small batches with natural breathable yarns, finished with matte horn buttons and French interior seams for year-round Indian climates.',
    className: 'type-body text-[#5B6066]',
  },
  {
    role: 'Small Label',
    tokenKey: 'smallLabel',
    familyLabel: 'Plus Jakarta Sans',
    spec: '12px · 500 · 1.40 · +0.04em',
    sample: 'Fashion Pillar · Initial Launch Collection · Bengaluru',
    className: 'type-small-label text-[#8A6A3B]',
  },
  {
    role: 'Navigation Link',
    tokenKey: 'navigation',
    familyLabel: 'Plus Jakarta Sans',
    spec: '14px · 500 · 1.20',
    sample: 'Shop   Categories   Search   Bag   About',
    className: 'type-nav text-[#172B3A]',
  },
  {
    role: 'Price & Technical Numerals',
    tokenKey: 'price',
    familyLabel: 'IBM Plex Mono (Tabular)',
    spec: '15px · 500 · tabular-nums',
    sample: '₹6,450 · Incl. 12% GST · SKU-VYR-0104',
    className: 'type-price text-[#172B3A]',
  },
  {
    role: 'Button Label',
    tokenKey: 'button',
    familyLabel: 'Plus Jakarta Sans',
    spec: '14px · 500 · 1.20 · +0.01em',
    sample: 'Explore Categories',
    className: 'type-button text-[#172B3A]',
  },
];
