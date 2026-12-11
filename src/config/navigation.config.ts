import type { NavigationConfig } from './storefront.schema';

export interface RouteBlueprint {
  path: string;
  samplePath: string;
  title: string;
  surface: 'customer' | 'admin';
  phaseStatus: 'Foundation Active' | 'Planned Route Shell';
  summary: string;
  editableAreas: string[];
  futureIntegrations: string[];
}

export const navigationConfig: NavigationConfig = {
  header: {
    sticky: true,
    logoVariant: 'primary',
    utilityBar: {
      visible: true,
      announcementText: 'VEYORA · Contemporary Indian Retail House · Bengaluru',
      infoLinks: [
        { id: 'util-track', label: 'Order Tracking', to: '/track/sample-order-token', visible: true },
        { id: 'util-help', label: 'Concierge', to: '/contact', visible: true },
        { id: 'util-admin', label: 'Admin Portal', to: '/admin', visible: true },
      ],
    },
  },
  primaryCustomerNav: [
    { id: 'nav-shop', label: 'Shop', to: '/shop', visible: true },
    { id: 'nav-about', label: 'About', to: '/about', visible: true },
    { id: 'nav-track', label: 'Track Order', to: '/track/sample-order-token', visible: true },
    { id: 'nav-contact', label: 'Concierge', to: '/contact', visible: true },
  ],
  categoryNav: [
    {
      id: 'cat-fashion',
      slug: 'fashion',
      label: 'Fashion',
      to: '/category/fashion',
      visible: true,
      editorialNote:
        'Initial launch department — contemporary Indian tailoring and refined everyday silhouettes. Inventory arrives in the upcoming catalogue phase.',
      columns: [
        {
          id: 'fashion-departments',
          heading: 'Departments',
          links: [
            { id: 'f-men', label: 'Men', to: '/category/fashion-men', visible: true },
            { id: 'f-women', label: 'Women', to: '/category/fashion-women', visible: true },
            { id: 'f-clothing', label: 'Clothing', to: '/category/fashion-clothing', visible: true },
            { id: 'f-footwear', label: 'Footwear', to: '/category/fashion-footwear', visible: true },
            { id: 'f-accessories', label: 'Accessories', to: '/category/fashion-accessories', visible: true },
          ],
        },
        {
          id: 'fashion-edits',
          heading: 'Curated Edits',
          links: [
            { id: 'f-new', label: 'New Arrivals', to: '/category/fashion-new-arrivals', visible: true },
            { id: 'f-featured', label: 'Featured Collections', to: '/category/fashion-featured', visible: true },
            { id: 'f-all', label: 'All Fashion Architecture', to: '/category/fashion', visible: true },
          ],
        },
      ],
      featuredVisual: {
        imagePath: '/src/assets/images/veyora_pillar_fashion_1796925201888.jpg',
        imageAlt: 'Handloom linen and khadi silk textile fold in soft daylight',
        caption: 'Fashion · Contemporary Everyday Tailoring',
        ctaLabel: 'Explore Fashion Shell',
        ctaTo: '/category/fashion',
      },
    },
    {
      id: 'cat-home-kitchen',
      slug: 'home-kitchen',
      label: 'Home & Kitchen',
      to: '/category/home-kitchen',
      visible: true,
      editorialNote:
        'Planned living and culinary department focused on stoneware, table linen, and quiet utility. Navigation structure only in Phase 03.',
      columns: [
        {
          id: 'home-spaces',
          heading: 'Home & Living',
          links: [
            { id: 'hk-decor', label: 'Home Decor', to: '/category/home-decor', visible: true },
            { id: 'hk-living', label: 'Living', to: '/category/home-living', visible: true },
            { id: 'hk-storage', label: 'Storage', to: '/category/home-storage', visible: true },
          ],
        },
        {
          id: 'home-culinary',
          heading: 'Kitchen & Table',
          links: [
            { id: 'hk-kitchen', label: 'Kitchen Essentials', to: '/category/kitchen-essentials', visible: true },
            { id: 'hk-dining', label: 'Dining', to: '/category/home-dining', visible: true },
            { id: 'hk-all', label: 'All Home & Kitchen', to: '/category/home-kitchen', visible: true },
          ],
        },
      ],
      featuredVisual: {
        imagePath: '/src/assets/images/veyora_pillar_home_1796925203324.jpg',
        imageAlt: 'Matte stoneware vessels and brushed brass accents on limestone',
        caption: 'Home & Kitchen · Tactile Living Objects',
        ctaLabel: 'Explore Home & Kitchen',
        ctaTo: '/category/home-kitchen',
      },
    },
    {
      id: 'cat-beauty',
      slug: 'beauty',
      label: 'Beauty',
      to: '/category/beauty',
      visible: true,
      editorialNote:
        'Planned personal care department anchored in thoughtful everyday rituals and botanical formulations. Inventory arrives in a later phase.',
      columns: [
        {
          id: 'beauty-rituals',
          heading: 'Daily Care',
          links: [
            { id: 'b-skincare', label: 'Skincare', to: '/category/beauty-skincare', visible: true },
            { id: 'b-haircare', label: 'Haircare', to: '/category/beauty-haircare', visible: true },
            { id: 'b-personal', label: 'Personal Care', to: '/category/beauty-personal-care', visible: true },
          ],
        },
        {
          id: 'beauty-objects',
          heading: 'Tools & Accessories',
          links: [
            { id: 'b-accessories', label: 'Beauty Accessories', to: '/category/beauty-accessories', visible: true },
            { id: 'b-all', label: 'All Beauty Architecture', to: '/category/beauty', visible: true },
          ],
        },
      ],
      featuredVisual: {
        imagePath: '/src/assets/images/veyora_pillar_lifestyle_1796925203753.jpg',
        imageAlt: 'Amber glass vessels and woven forest linen in natural side light',
        caption: 'Beauty · Considered Personal Rituals',
        ctaLabel: 'Explore Beauty Shell',
        ctaTo: '/category/beauty',
      },
    },
    {
      id: 'cat-lifestyle',
      slug: 'lifestyle',
      label: 'Lifestyle',
      to: '/category/lifestyle',
      visible: true,
      editorialNote:
        'Planned travel companions, workspace objects, and everyday essentials curated for durability. Navigation placeholder only.',
      columns: [
        {
          id: 'lifestyle-carry',
          heading: 'Everyday & Journeys',
          links: [
            { id: 'l-travel', label: 'Travel', to: '/category/lifestyle-travel', visible: true },
            { id: 'l-essentials', label: 'Everyday Essentials', to: '/category/lifestyle-everyday-essentials', visible: true },
            { id: 'l-accessories', label: 'Lifestyle Accessories', to: '/category/lifestyle-accessories', visible: true },
          ],
        },
        {
          id: 'lifestyle-house',
          heading: 'House Exploration',
          links: [
            { id: 'l-all', label: 'All Lifestyle Architecture', to: '/category/lifestyle', visible: true },
            { id: 'l-about', label: 'Our Curation Philosophy', to: '/about', visible: true },
          ],
        },
      ],
      featuredVisual: {
        imagePath: '/src/assets/images/veyora_editorial_hero_1796925201111.jpg',
        imageAlt: 'Sunlit architectural Indian courtyard with travertine stone and tailored outerwear',
        caption: 'Lifestyle · Calm Objects for Daily Rhythm',
        ctaLabel: 'Explore Lifestyle Shell',
        ctaTo: '/category/lifestyle',
      },
    },
    {
      id: 'cat-electronics',
      slug: 'electronics',
      label: 'Electronics',
      to: '/category/electronics',
      visible: true,
      editorialNote:
        'Future expansion category for understated personal audio, mobile companions, and home technology. No live SKU inventory in Phase 03.',
      columns: [
        {
          id: 'electronics-personal',
          heading: 'Personal Tech',
          links: [
            { id: 'e-audio', label: 'Audio', to: '/category/electronics-audio', visible: true },
            { id: 'e-mobile', label: 'Mobile Accessories', to: '/category/electronics-mobile-accessories', visible: true },
          ],
        },
        {
          id: 'electronics-living',
          heading: 'Connected Everyday',
          links: [
            { id: 'e-smart', label: 'Smart Gadgets', to: '/category/electronics-smart-gadgets', visible: true },
            { id: 'e-everyday', label: 'Everyday Electronics', to: '/category/electronics-everyday', visible: true },
            { id: 'e-all', label: 'All Electronics Architecture', to: '/category/electronics', visible: true },
          ],
        },
      ],
      featuredVisual: {
        imagePath: '/src/assets/images/veyora_pillar_home_1796925203324.jpg',
        imageAlt: 'Minimalist sculptural living surfaces in warm daylight',
        caption: 'Electronics · Quiet Everyday Technology',
        ctaLabel: 'Explore Electronics Shell',
        ctaTo: '/category/electronics',
      },
    },
  ],
  mobileNav: {
    visible: true,
    showUtilityLinks: true,
  },
  footerColumns: [
    {
      id: 'footer-shop',
      heading: 'Shop',
      links: [
        { id: 'fs-fashion', label: 'Fashion', to: '/category/fashion', visible: true },
        { id: 'fs-home', label: 'Home & Kitchen', to: '/category/home-kitchen', visible: true },
        { id: 'fs-beauty', label: 'Beauty', to: '/category/beauty', visible: true },
        { id: 'fs-lifestyle', label: 'Lifestyle', to: '/category/lifestyle', visible: true },
        { id: 'fs-electronics', label: 'Electronics', to: '/category/electronics', visible: true },
      ],
    },
    {
      id: 'footer-care',
      heading: 'Customer Care',
      links: [
        { id: 'fc-contact', label: 'Contact Us', to: '/contact', visible: true },
        { id: 'fc-help', label: 'Help Centre', to: '/help', visible: true },
        { id: 'fc-track', label: 'Order Tracking', to: '/track/sample-order-token', visible: true },
        { id: 'fc-shipping', label: 'Shipping Policy', to: '/policies/shipping', visible: true },
        { id: 'fc-returns', label: 'Return & Refund Policy', to: '/policies/returns', visible: true },
        { id: 'fc-privacy', label: 'Privacy Policy', to: '/policies/privacy', visible: true },
        { id: 'fc-terms', label: 'Terms & Conditions', to: '/policies/terms', visible: true },
      ],
    },
    {
      id: 'footer-about',
      heading: 'About',
      links: [
        { id: 'fa-about', label: 'About VEYORA', to: '/about', visible: true },
        { id: 'fa-philosophy', label: 'Our Philosophy', to: '/about#philosophy', visible: true },
        { id: 'fa-shop', label: 'Shop Directory', to: '/shop', visible: true },
        { id: 'fa-admin', label: 'Admin Portal', to: '/admin/login', visible: true },
      ],
    },
  ],
  footer: {
    showNewsletter: true,
    newsletterHeading: 'Journal & Launch Dispatches',
    newsletterDescription:
      'Occasional notes on our debut fashion collection, Indian craft partners, and upcoming living categories.',
    newsletterStatusNotice:
      'Subscription processing will be activated in a future release. Email addresses are not collected or transmitted in Phase 03.',
    regionLabel: 'India · English · INR (₹)',
    showPaymentIcons: false,
    configuredPaymentMethods: [],
    socialLinks: [
      { id: 'soc-instagram', platform: 'Instagram', handle: '@veyora.in', to: '/contact', visible: true },
      { id: 'soc-pinterest', platform: 'Pinterest', handle: 'veyora', to: '/contact', visible: true },
      { id: 'soc-linkedin', platform: 'LinkedIn', handle: 'VEYORA Retail', to: '/contact', visible: true },
    ],
    legalLinks: [
      { id: 'leg-privacy', label: 'Privacy Policy', to: '/policies/privacy', visible: true },
      { id: 'leg-terms', label: 'Terms & Conditions', to: '/policies/terms', visible: true },
    ],
  },
  adminGroups: [
    {
      id: 'group-overview',
      label: 'Foundation',
      items: [
        {
          id: 'admin-home',
          label: 'Overview',
          to: '/admin',
          description: 'Architecture summary, route registry, and integration readiness.',
          phaseTarget: 'Phase 01–02 Active',
        },
        {
          id: 'admin-brand-guidelines',
          label: 'Brand Guidelines',
          to: '/brand-guidelines',
          description: 'Logo system, color & typography tokens, and editorial art direction.',
          phaseTarget: 'Phase 02 Active',
        },
        {
          id: 'admin-settings',
          label: 'Storefront Settings',
          to: '/admin/settings',
          description: 'Centralized Zod-validated config editor, high-thinking advisor, and deep research.',
          phaseTarget: 'Phase 01–02 Active / CMS Future',
        },
      ],
    },
    {
      id: 'group-catalogue',
      label: 'Catalogue & Brand',
      items: [
        {
          id: 'admin-catalogue-overview',
          label: 'Catalogue Overview',
          to: '/admin/catalogue',
          description: 'Live Firestore category & product publishing summary and catalogue readiness.',
          phaseTarget: 'Phase 05 Active',
        },
        {
          id: 'admin-products',
          label: 'Products',
          to: '/admin/catalogue/products',
          description: 'Multi-category SKU catalogue, INR pricing, variants, attributes, and publishing lifecycle.',
          phaseTarget: 'Phase 05 Active',
        },
        {
          id: 'admin-categories',
          label: 'Categories',
          to: '/admin/catalogue/categories',
          description: 'Multi-category parent/subcategory taxonomy with active visibility and display ordering.',
          phaseTarget: 'Phase 05 Active',
        },
        {
          id: 'admin-suppliers',
          label: 'Suppliers',
          to: '/admin/suppliers',
          description: 'Indian brand partners, workshops, GSTIN metadata, and fulfillment lead times.',
          phaseTarget: 'Upcoming Supply Phase',
        },
        {
          id: 'admin-import',
          label: 'Import Center',
          to: '/admin/import-center',
          description: 'Validated CSV/JSON bulk catalogue ingestion pipeline with Zod preflight checks.',
          phaseTarget: 'Upcoming Ingestion Phase',
        },
        {
          id: 'admin-media',
          label: 'Media & Layer Studio',
          to: '/admin/media',
          description: 'High-resolution visual asset studio, editable SVG layer composer, and Cloudinary readiness.',
          phaseTarget: 'Phase 01 Studio Active',
        },
      ],
    },
    {
      id: 'group-commerce',
      label: 'Operations',
      items: [
        {
          id: 'admin-inventory',
          label: 'Inventory',
          to: '/admin/inventory',
          description: 'Authoritative stock levels, low-stock thresholds, and append-only movement ledger.',
          phaseTarget: 'Phase 07 Active',
        },
        {
          id: 'admin-fulfilment',
          label: 'Fulfilment',
          to: '/admin/fulfilment',
          description: 'Order fulfilment lifecycle, packing/dispatch progression, and atomic stock reservations.',
          phaseTarget: 'Phase 07 Active',
        },
        {
          id: 'admin-orders',
          label: 'Orders',
          to: '/admin/orders',
          description: 'Server-verified order records, immutable snapshots, and validated order lifecycle transitions.',
          phaseTarget: 'Phase 06 Active',
        },
        {
          id: 'admin-customers',
          label: 'Customers',
          to: '/admin/customers',
          description: 'Customer profiles, saved Indian pincode addresses, and support timeline.',
          phaseTarget: 'Upcoming Auth & CRM Phase',
        },
        {
          id: 'admin-payments',
          label: 'Payments',
          to: '/admin/payments',
          description: 'Razorpay UPI, card, netbanking ledger, and refund reconciliation.',
          phaseTarget: 'Upcoming Payments Phase',
        },
        {
          id: 'admin-shipments',
          label: 'Shipments',
          to: '/admin/shipments',
          description: 'Courier AWB assignment, milestone webhooks, and return pickups.',
          phaseTarget: 'Upcoming Logistics Phase',
        },
        {
          id: 'admin-reviews',
          label: 'Reviews',
          to: '/admin/reviews',
          description: 'Verified-buyer review moderation queue without fabricated ratings.',
          phaseTarget: 'Upcoming Community Phase',
        },
      ],
    },
  ],
};

export const customerRouteBlueprints: RouteBlueprint[] = [
  {
    path: '/',
    samplePath: '/',
    title: 'Editorial Foundation Home',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Brand positioning, category roadmap, design system specimen, and CMS-ready section architecture.',
    editableAreas: ['Homepage banners', 'Section order & visibility', 'Brand identity & tagline'],
    futureIntegrations: ['Cloud Firestore CMS', 'Cloudinary CDN', 'Analytics'],
  },
  {
    path: '/shop',
    samplePath: '/shop',
    title: 'Dynamic Shop Catalogue',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Firestore-backed storefront catalogue with active category filters, attribute facets, sorting, and pagination.',
    editableAreas: ['Published products', 'Active categories', 'Attribute facets'],
    futureIntegrations: ['Cloud Firestore', 'Cloudinary Media'],
  },
  {
    path: '/category/:slug',
    samplePath: '/category/fashion',
    title: 'Dynamic Category Discovery',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Dynamic category and subcategory landing view resolved from Firestore by URL slug.',
    editableAreas: ['Category metadata', 'Subcategory filters', 'Category SEO metadata'],
    futureIntegrations: ['Cloud Firestore', 'Cloudinary Media'],
  },
  {
    path: '/products/:slug',
    samplePath: '/products/editorial-template',
    title: 'Dynamic Product Detail',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Published product gallery, INR pricing, variants, attributes, care details, and related items.',
    editableAreas: ['Product gallery', 'Variants & pricing', 'Attributes & SEO metadata'],
    futureIntegrations: ['Cloud Firestore', 'Cart & Checkout (Future Phase)'],
  },
  {
    path: '/search',
    samplePath: '/search',
    title: 'Live Catalogue Search',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Case-insensitive product, category, brand, and SKU search backed by live published Firestore records.',
    editableAreas: ['Published catalogue metadata', 'Category taxonomy'],
    futureIntegrations: ['Cloud Firestore Catalogue Index'],
  },
  {
    path: '/cart',
    samplePath: '/cart',
    title: 'Persistent Shopping Bag',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Firestore-backed persistent shopping bag storing only productId and quantity, hydrated from live published catalogue pricing.',
    editableAreas: ['Catalogue pricing', 'Availability state'],
    futureIntegrations: ['Cloud Firestore', 'Server Checkout Quotes'],
  },
  {
    path: '/checkout',
    samplePath: '/checkout',
    title: 'Checkout Preparation',
    surface: 'customer',
    phaseStatus: 'Foundation Active',
    summary: 'Bag review, Indian address book selection, server-generated checkout quote, and honest disabled payment adapter status.',
    editableAreas: ['Saved Indian addresses', 'Server tax/shipping config', 'Payment gateway activation'],
    futureIntegrations: ['Razorpay Test/Live Payments', 'Firebase Auth', 'Orders'],
  },
  {
    path: '/track/:token',
    samplePath: '/track/sample-order-token',
    title: 'Order Tracking Shell',
    surface: 'customer',
    phaseStatus: 'Planned Route Shell',
    summary: 'Tokenized shipment timeline route for public, privacy-safe parcel tracking without exposing order IDs.',
    editableAreas: ['Tracking status copy', 'Support escalation links'],
    futureIntegrations: ['Courier Webhooks', 'Transactional Notifications'],
  },
  {
    path: '/about',
    samplePath: '/about',
    title: 'House Story & Editorial Ethos',
    surface: 'customer',
    phaseStatus: 'Planned Route Shell',
    summary: 'Brand manifesto, Indian craft philosophy, and multi-category curation standards.',
    editableAreas: ['Brand story blocks', 'Editorial imagery', 'SEO metadata'],
    futureIntegrations: ['Cloud Firestore CMS'],
  },
  {
    path: '/contact',
    samplePath: '/contact',
    title: 'Concierge & Contact Shell',
    surface: 'customer',
    phaseStatus: 'Planned Route Shell',
    summary: 'Customer care hours, concierge contact channels, and supplier partnership inquiry boundary.',
    editableAreas: ['Support hours', 'Contact channels', 'Policy links'],
    futureIntegrations: ['Email & Notification Service'],
  },
];

export const adminRoutePaths = [
  '/admin/login',
  '/admin',
  '/admin/catalogue',
  '/admin/catalogue/products',
  '/admin/catalogue/products/new',
  '/admin/catalogue/categories',
  '/admin/products',
  '/admin/categories',
  '/admin/suppliers',
  '/admin/import-center',
  '/admin/media',
  '/admin/inventory',
  '/admin/fulfilment',
  '/admin/orders',
  '/admin/customers',
  '/admin/payments',
  '/admin/shipments',
  '/admin/reviews',
  '/admin/settings',
] as const;
