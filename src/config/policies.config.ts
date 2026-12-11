import type { FutureIntegration, PoliciesConfig, SeoConfig } from './storefront.schema';

export const seoConfig: SeoConfig = {
  defaultTitle: 'VEYORA — Curated for Everyday Living',
  titleTemplate: '%s · VEYORA',
  defaultDescription:
    'VEYORA is a contemporary Indian multi-category online retail destination beginning with fashion and expanding into home, kitchen, beauty, lifestyle, and electronics.',
  openGraphLocale: 'en_IN',
  socialImage: '/src/assets/brand/social/veyora-og-default.svg',
  robotsPolicy: 'index, follow',
};

export const policiesConfig: PoliciesConfig = {
  shipping: {
    serviceableRegions: 'Pan-India serviceable pincodes (metro & Tier 1–3 hubs)',
    dispatchWindowNote: 'Standard dispatch window policy configurable per supplier in future phases.',
    freeShippingThresholdInr: 2999,
  },
  returns: {
    returnWindowDays: 14,
    policySummary:
      'Unused items in original packaging are eligible for inspection-backed returns or exchanges within the configured category window.',
  },
  checkout: {
    currency: 'INR',
    gstInclusivePricing: true,
    supportedPaymentMethods: ['UPI', 'Credit & Debit Cards', 'Netbanking', 'Cash on Delivery (Configurable)'],
    guestCheckoutPlanned: true,
  },
  promotions: {
    couponsEnabledInFuturePhase: true,
    stackingPolicy: 'Single promotional code per order unless explicitly configured in campaign rules.',
  },
  notifications: {
    channelsPlanned: ['email', 'sms', 'whatsapp'],
    senderIdentity: 'VEYORA Concierge <concierge@veyora.in>',
  },
};

export const futureIntegrations: FutureIntegration[] = [
  {
    id: 'firebase-auth',
    name: 'Firebase Authentication',
    category: 'Identity & Access',
    targetPhase: 'Future Auth Phase',
    status: 'planned',
    envKeys: ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN'],
    purpose: 'Role-based admin protection and optional customer sign-in with Indian phone/email flows.',
  },
  {
    id: 'cloud-firestore',
    name: 'Cloud Firestore & Security Rules',
    category: 'Database & CMS',
    targetPhase: 'Future Persistence Phase',
    status: 'planned',
    envKeys: ['VITE_FIREBASE_PROJECT_ID'],
    purpose: 'Persistent storefront CMS settings, product catalogue, categories, orders, and audit trails.',
  },
  {
    id: 'cloudinary',
    name: 'Cloudinary Media Pipeline',
    category: 'Asset Delivery',
    targetPhase: 'Future Media Phase',
    status: 'planned',
    envKeys: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
    purpose: 'Responsive product imagery, gallery video transcoding, and automated format optimization.',
  },
  {
    id: 'razorpay',
    name: 'Razorpay India',
    category: 'Payments',
    targetPhase: 'Future Checkout Phase',
    status: 'planned',
    envKeys: [
      'PAYMENT_MODE',
      'RAZORPAY_TEST_KEY_ID',
      'RAZORPAY_TEST_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
    ],
    purpose: 'Disabled by default in Phase 06; optional isolated test-mode signature verification only. Live UPI/card/netbanking capture remains blocked.',
  },
  {
    id: 'courier-logistics',
    name: 'Indian Courier & Shipping APIs',
    category: 'Fulfillment',
    targetPhase: 'Future Logistics Phase',
    status: 'planned',
    envKeys: ['COURIER_API_BASE_URL', 'COURIER_API_TOKEN'],
    purpose: 'Pincode serviceability checks, AWB generation, manifest scheduling, and live tracking tokens.',
  },
  {
    id: 'notifications',
    name: 'Email & Notification Service',
    category: 'Communications',
    targetPhase: 'Future Operations Phase',
    status: 'planned',
    envKeys: ['NOTIFICATION_PROVIDER_API_KEY', 'NOTIFICATION_FROM_EMAIL'],
    purpose: 'Template-driven order confirmations, shipment alerts, and concierge correspondence.',
  },
  {
    id: 'analytics',
    name: 'Google Analytics / Measurement',
    category: 'Insights',
    targetPhase: 'Future Growth Phase',
    status: 'planned',
    envKeys: ['VITE_ANALYTICS_MEASUREMENT_ID'],
    purpose: 'Privacy-conscious storefront funnel telemetry and merchandising conversion insights.',
  },
];
