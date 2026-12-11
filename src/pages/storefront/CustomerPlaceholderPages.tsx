import { useParams } from 'react-router-dom';
import { RoutePlaceholder } from '../../components/foundation/RoutePlaceholder';
import { formatInrAmount } from '../../config';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { findCategoryBySlug } from '../../utils/navigationHelpers';

export function ShopPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Customer Storefront"
      routePattern="/shop"
      title="Shop Directory Foundation"
      description="Multi-category storefront catalogue shell designed for disciplined 3-column desktop and 2-column tablet grids, GST-inclusive INR pricing, and facet filtering once real products are introduced."
      plannedCapabilities={[
        'Multi-category collection filtering across fashion, home, kitchen, beauty, lifestyle, and electronics.',
        'Uniform aspect-ratio product cards with subtle hover lift and zero promotional clutter.',
        'Sort controls, size/material facets, and pagination backed by Cloud Firestore queries.',
      ]}
      schemaFields={[
        'ProductModel.slug',
        'ProductModel.categoryId',
        'ProductVariant.priceInPaise',
        'ProductModel.gstRatePercent',
        'ProductModel.mediaGallery[]',
      ]}
      futureIntegrations={[
        'Cloud Firestore Catalogue Collection',
        'Cloudinary Responsive Image Delivery',
        'Admin CMS Featured Merchandising Order',
      ]}
      primaryAction={{ label: 'Try Semantic Discovery', to: '/search' }}
      secondaryAction={{ label: 'Return to Foundation Home', to: '/' }}
    />
  );
}

export function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const { config } = useStorefrontConfig();
  const matchedPillar = config.homepage.pillars.find((p) => p.slug === slug);
  const matchedNav = findCategoryBySlug(config.navigation.categoryNav, slug);

  const resolvedTitle = matchedNav?.subcategory
    ? `${matchedNav.category.label} · ${matchedNav.subcategory.label}`
    : matchedNav
      ? `${matchedNav.category.label} — Category Shell`
      : matchedPillar
        ? `${matchedPillar.name} — Category Shell`
        : 'Dynamic Category Shell';

  const resolvedDescription = matchedNav?.subcategory
    ? `Navigation subcategory under ${matchedNav.category.label}. ${matchedNav.category.editorialNote}`
    : matchedNav
      ? `${matchedNav.category.editorialNote} Planned subcategories: ${matchedNav.category.columns
          .flatMap((col) => col.links.map((l) => l.label))
          .join(', ')}.`
      : matchedPillar
        ? `${matchedPillar.summary} Subcategories prepared: ${matchedPillar.subcategories.join(', ')}.`
        : 'Dynamic category and subcategory route ready to resolve category heroes, editorial copy, and filtered product grids by URL slug.';

  return (
    <RoutePlaceholder
      surfaceLabel={matchedNav ? `${matchedNav.category.label} Navigation` : 'Category Route'}
      routePattern="/category/:slug"
      resolvedParam={slug ?? 'fashion'}
      title={resolvedTitle}
      description={resolvedDescription}
      plannedCapabilities={[
        'CMS-editable category hero banner, intro prose, and subcategory navigation.',
        'Faceted attribute filtering tuned per vertical (e.g., weave & size for fashion, dimensions for homeware).',
        'Dynamic SEO titles and canonical metadata resolved per category slug — no inventory is live in Phase 03.',
      ]}
      schemaFields={[
        'CategoryModel.slug',
        'CategoryModel.parentId',
        'CategoryModel.displayOrder',
        'CategoryModel.seoTitle',
        'CategoryModel.isVisible',
      ]}
      futureIntegrations={[
        'Cloud Firestore Category Hierarchy',
        'Cloudinary Editorial Hero Media',
      ]}
      primaryAction={{ label: 'Inspect Product Shell', to: '/products/editorial-template' }}
      secondaryAction={{ label: 'Back to Shop Shell', to: '/shop' }}
    />
  );
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="Product Detail Route"
      routePattern="/products/:slug"
      resolvedParam={slug ?? 'editorial-template'}
      title="Product Detail Page Shell"
      description={`Prepared for a contiguous two-column purchase architecture: sticky media & video gallery paired with variant selection, GST-inclusive INR pricing, and Indian pincode delivery estimates (${config.policies.returns.returnWindowDays}-day return policy window).`}
      plannedCapabilities={[
        'Multi-angle high-resolution gallery and product video playback via Cloudinary.',
        'Variant matrix for size, color, finish, SKU stock availability, and transparent INR tax breakdown.',
        'Verified-buyer reviews and Indian pincode dispatch estimation without fake ratings or urgency timers.',
      ]}
      schemaFields={[
        'ProductModel.variants[]',
        'ProductVariant.sku',
        'ProductModel.hsnCode',
        'ProductModel.mediaGallery[]',
        'ReviewModel.verifiedPurchase',
      ]}
      futureIntegrations={[
        'Cloud Firestore Product & Inventory Docs',
        'Cloudinary Image & Video Gallery',
        'Indian Courier Pincode Serviceability API',
      ]}
      primaryAction={{ label: 'Inspect Shopping Bag Shell', to: '/cart' }}
      secondaryAction={{ label: 'Explore Categories', to: '/category/fashion' }}
    />
  );
}

export function CartPage() {
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="Shopping Bag"
      routePattern="/cart"
      title="Shopping Bag Foundation"
      description={`Empty bag architectural shell prepared for itemized variant controls, promotional code validation, and complimentary shipping threshold calculation (currently configured at ${formatInrAmount(config.policies.shipping.freeShippingThresholdInr)}).`}
      plannedCapabilities={[
        'Line-item quantity adjustments, variant summaries, and real-time stock validation.',
        'Promotional coupon code application governed by centralized campaign rules.',
        'Clear INR subtotal, GST summary, and shipping estimation before entering checkout.',
      ]}
      schemaFields={[
        'OrderLineItem.variantId',
        'OrderLineItem.quantity',
        'OrderLineItem.unitPriceInPaise',
        'PromotionalCampaign.code',
      ]}
      futureIntegrations={[
        'Client + Firestore Synced Cart State',
        'Promotions & Coupon Validation Service',
      ]}
      primaryAction={{ label: 'Inspect Checkout Shell', to: '/checkout' }}
      secondaryAction={{ label: 'Return to Foundation Home', to: '/' }}
    />
  );
}

export function CheckoutPage() {
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="Checkout Architecture"
      routePattern="/checkout"
      title="Indian Checkout Flow Foundation"
      description={`Prepared checkout boundary for Indian delivery addresses, 6-digit pincode validation, and secure server-verified payments (${config.policies.checkout.supportedPaymentMethods.join(', ')}).`}
      plannedCapabilities={[
        'Structured Indian address capture with state, pincode validation, and optional guest checkout.',
        'Server-signed Razorpay order creation and webhook verification for UPI, cards, and netbanking.',
        'Configurable Cash on Delivery verification and itemized GST order receipt generation.',
      ]}
      schemaFields={[
        'CustomerAddress.pincode',
        'OrderModel.trackingToken',
        'PaymentRecord.gateway',
        'PaymentRecord.gatewayPaymentId',
      ]}
      futureIntegrations={[
        'Razorpay Indian Payment Gateway (Server-Side Secrets)',
        'Firebase Authentication (Optional Account Linking)',
        'Transactional Email & WhatsApp Confirmation',
      ]}
      primaryAction={{ label: 'Inspect Order Tracking Shell', to: '/track/sample-order-token' }}
      secondaryAction={{ label: 'Back to Shopping Bag', to: '/cart' }}
    />
  );
}

export function OrderTrackingPage() {
  const { token } = useParams<{ token: string }>();

  return (
    <RoutePlaceholder
      surfaceLabel="Shipment Tracking"
      routePattern="/track/:token"
      resolvedParam={token ?? 'sample-order-token'}
      title="Tokenized Order Tracking Shell"
      description="Privacy-safe public shipment status route resolved via signed tracking token rather than sequential order numbers. Ready for courier milestone webhooks in the logistics phase."
      plannedCapabilities={[
        'Chronological fulfillment milestones: Confirmed, Packed, Picked Up, In Transit, Out for Delivery, Delivered.',
        'Courier partner name, AWB reference, and estimated arrival window.',
        'Direct concierge escalation link and return initiation eligibility indicator.',
      ]}
      schemaFields={[
        'OrderModel.trackingToken',
        'ShipmentRecord.courierPartner',
        'ShipmentRecord.awbNumber',
        'ShipmentRecord.status',
      ]}
      futureIntegrations={[
        'Indian Courier Aggregator Webhooks',
        'Cloud Firestore Order & Shipment Subcollections',
      ]}
      primaryAction={{ label: 'Contact Concierge', to: '/contact' }}
      secondaryAction={{ label: 'Return to Foundation Home', to: '/' }}
    />
  );
}

export function AboutPage() {
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="House Ethos"
      routePattern="/about"
      title={`About ${config.brand.name}`}
      description={`${config.brand.positioning} Headquartered in ${config.brand.registeredCity}, every touchpoint is governed by centralized CMS configuration to preserve editorial calm as categories grow.`}
      plannedCapabilities={[
        'CMS-managed brand narrative, craft standards, and material sourcing transparency.',
        'Regional Indian artisan and supplier spotlight essays without generic template filler.',
        'Dedicated sustainability, care guides, and multi-category curation charter.',
      ]}
      schemaFields={[
        'BrandConfig.positioning',
        'BrandConfig.registeredCity',
        'SeoConfig.defaultDescription',
      ]}
      futureIntegrations={[
        'Cloud Firestore Editorial Pages CMS',
        'Cloudinary Editorial Lookbook Assets',
      ]}
      primaryAction={{ label: 'Explore Category Architecture', to: '/category/fashion' }}
      secondaryAction={{ label: 'Contact & Concierge', to: '/contact' }}
    />
  );
}

export function ContactPage() {
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="Concierge & Inquiries"
      routePattern="/contact"
      title="Concierge & Contact Foundation"
      description={`Centralized support channel foundation for ${config.brand.name}. Concierge email: ${config.brand.contactEmail} · Hours: ${config.brand.supportHours}.`}
      plannedCapabilities={[
        'Customer care ticket intake routed cleanly to support email/helpdesk workflows.',
        'Dedicated Indian brand & artisan supplier onboarding inquiry form.',
        'Published shipping regions, 14-day return policy summary, and grievance officer details.',
      ]}
      schemaFields={[
        'BrandConfig.contactEmail',
        'BrandConfig.supportHours',
        'PoliciesConfig.shipping',
        'PoliciesConfig.returns',
      ]}
      futureIntegrations={[
        'Transactional Email & Notification Provider',
        'Supplier Intake Workflow in Admin Portal',
      ]}
      primaryAction={{ label: 'Return to Foundation Home', to: '/' }}
      secondaryAction={{ label: 'Admin Portal', to: '/admin/login' }}
    />
  );
}

export function AccountPlaceholderPage() {
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="Customer Account · Future Placeholder"
      routePattern="/account"
      title="Customer Account & Sign-In Boundary"
      description={`Dedicated route placeholder for ${config.brand.name} customer authentication, saved Indian delivery addresses, and order history. Authentication is intentionally not active in Phase 03.`}
      plannedCapabilities={[
        'Firebase Authentication sign-in (email / phone OTP / Google) introduced in the dedicated Auth phase.',
        'Saved Indian delivery addresses with 6-digit pincode verification and default shipping preference.',
        'Order history, downloadable GST invoices, and direct return initiation.',
      ]}
      schemaFields={[
        'CustomerProfile.uid',
        'CustomerProfile.displayName',
        'CustomerAddress.pincode',
        'CustomerProfile.defaultAddressId',
      ]}
      futureIntegrations={[
        'Firebase Authentication',
        'Cloud Firestore Customer Profiles & Security Rules',
      ]}
      primaryAction={{ label: 'Track an Order Token', to: '/track/sample-order-token' }}
      secondaryAction={{ label: 'Return to Foundation Home', to: '/' }}
    />
  );
}

export function WishlistPlaceholderPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Saved Items · Future Placeholder"
      routePattern="/wishlist"
      title="Wishlist & Saved Curation Boundary"
      description="Placeholder destination for saved VEYORA pieces across fashion, home, kitchen, beauty, lifestyle, and electronics. Wishlist persistence and real product catalogues arrive in upcoming phases."
      plannedCapabilities={[
        'One-tap save and organize items across multi-category collections without fabricated counts.',
        'Cross-device sync once customer authentication and Firestore persistence are connected.',
        'Direct move-to-bag workflow with real-time variant availability checks.',
      ]}
      schemaFields={[
        'WishlistDocument.customerId',
        'WishlistItem.productId',
        'WishlistItem.variantId',
        'WishlistItem.savedAt',
      ]}
      futureIntegrations={[
        'Cloud Firestore Wishlist Subcollection',
        'Firebase Authentication',
      ]}
      primaryAction={{ label: 'Explore Fashion Shell', to: '/category/fashion' }}
      secondaryAction={{ label: 'Open Shopping Bag Shell', to: '/cart' }}
    />
  );
}

export function HelpCentrePlaceholderPage() {
  const { config } = useStorefrontConfig();

  return (
    <RoutePlaceholder
      surfaceLabel="Customer Care · Future Placeholder"
      routePattern="/help"
      title="Help Centre & Care Guidance"
      description={`Self-service knowledge base shell for sizing, pan-India delivery, returns, and order care. Concierge hours: ${config.brand.supportHours} (${config.brand.contactEmail}).`}
      plannedCapabilities={[
        'Structured FAQ guidance covering sizing, handloom garment care, GST invoicing, and returns.',
        'Order tracking lookup and return eligibility guidance.',
        'Direct concierge escalation pathway without fabricated live-chat widgets.',
      ]}
      schemaFields={[
        'HelpArticle.slug',
        'HelpArticle.category',
        'PoliciesConfig.returns.returnWindowDays',
      ]}
      futureIntegrations={[
        'Cloud Firestore CMS Help Articles',
        'Support Ticketing & Email Workflow',
      ]}
      primaryAction={{ label: 'Contact Concierge', to: '/contact' }}
      secondaryAction={{ label: 'Order Tracking Shell', to: '/track/sample-order-token' }}
    />
  );
}

export function PolicyPlaceholderPage() {
  const { policySlug } = useParams<{ policySlug: string }>();
  const { config } = useStorefrontConfig();

  const policyMap: Record<string, { title: string; description: string }> = {
    shipping: {
      title: 'Shipping Policy Foundation',
      description: `Serviceable region configuration: ${config.policies.shipping.serviceableRegions}. Standard dispatch note: ${config.policies.shipping.dispatchWindowNote}. Configured complimentary shipping threshold: ${formatInrAmount(config.policies.shipping.freeShippingThresholdInr)}. Full published policy copy arrives before public commerce launch.`,
    },
    returns: {
      title: 'Return & Refund Policy Foundation',
      description: `${config.policies.returns.policySummary} Configured return window: ${config.policies.returns.returnWindowDays} days from delivery. Complete category-specific eligibility terms will be published in the commerce phase.`,
    },
    privacy: {
      title: 'Privacy Policy Foundation',
      description:
        'Legal notice placeholder for India DPDP Act compliance, customer data governance, and cookie transparency. No customer accounts, newsletter emails, or payment details are collected in Phase 03.',
    },
    terms: {
      title: 'Terms & Conditions Foundation',
      description:
        'Legal terms shell governing future VEYORA retail orders, INR GST-inclusive pricing disclosures, intellectual property, and jurisdiction in Bengaluru, India.',
    },
  };

  const entry = policyMap[policySlug ?? ''] ?? {
    title: 'Storefront Policy Shell',
    description:
      'Centralized policy document route prepared for CMS-managed legal and customer care disclosures.',
  };

  return (
    <RoutePlaceholder
      surfaceLabel="Policies & Legal"
      routePattern="/policies/:policySlug"
      resolvedParam={policySlug ?? 'shipping'}
      title={entry.title}
      description={entry.description}
      plannedCapabilities={[
        'CMS-managed legal & customer policy prose with version timestamps.',
        'Automatic synchronization with configured return windows and shipping thresholds.',
      ]}
      schemaFields={[
        'PoliciesConfig.shipping',
        'PoliciesConfig.returns',
        'PolicyDocument.effectiveDate',
      ]}
      futureIntegrations={['Cloud Firestore Legal & Policy CMS']}
      primaryAction={{ label: 'Contact Concierge', to: '/contact' }}
      secondaryAction={{ label: 'Return to Foundation Home', to: '/' }}
    />
  );
}

