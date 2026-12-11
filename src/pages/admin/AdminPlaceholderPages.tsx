import { RoutePlaceholder } from '../../components/foundation/RoutePlaceholder';

export function AdminProductsPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Catalogue"
      routePattern="/admin/products"
      title="Products Management Shell"
      description="Protected admin route prepared for creating, editing, and archiving multi-variant Indian retail products with GST/HSN codes, pricing in paise, and Cloudinary galleries."
      plannedCapabilities={[
        'Multi-variant SKU editor (size, fabric, finish, inventory stock, INR pricing).',
        'Rich editorial descriptions, care guides, and per-product SEO metadata.',
        'Draft / Active / Archived lifecycle state management backed by Cloud Firestore.',
      ]}
      schemaFields={[
        'ProductModel.id',
        'ProductModel.slug',
        'ProductModel.variants[]',
        'ProductModel.gstRatePercent',
        'ProductModel.hsnCode',
      ]}
      futureIntegrations={[
        'Cloud Firestore Products Collection',
        'Cloudinary Image & Video Uploads',
      ]}
      primaryAction={{ label: 'Open Media & Layer Studio', to: '/admin/media' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminCategoriesPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Taxonomy"
      routePattern="/admin/categories"
      title="Categories & Subcategories Shell"
      description="Route shell for organizing VEYORA's expanding category tree—beginning with fashion and scaling cleanly into home, kitchen, beauty, lifestyle, and electronics."
      plannedCapabilities={[
        'Hierarchical parent-child category editor with drag-free deterministic display order.',
        'Per-category hero media, editorial intro copy, and visibility toggle.',
        'Automatic storefront navigation and footer menu synchronization.',
      ]}
      schemaFields={[
        'CategoryModel.slug',
        'CategoryModel.parentId',
        'CategoryModel.displayOrder',
        'CategoryModel.launchWave',
      ]}
      futureIntegrations={['Cloud Firestore Categories Collection', 'Storefront Config Sync']}
      primaryAction={{ label: 'Open Storefront Settings', to: '/admin/settings' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminSuppliersPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Supply Chain"
      routePattern="/admin/suppliers"
      title="Suppliers Directory Shell"
      description="Prepared operational registry for Indian ateliers, workshops, and brand partners with GSTIN records, origin states, and fulfillment lead times."
      plannedCapabilities={[
        'Supplier onboarding dossier with legal entity name, GSTIN, and dispatch city.',
        'Lead-time configuration per supplier feeding storefront delivery estimates.',
        'Active/Archived partner lifecycle controls linked to catalogue SKUs.',
      ]}
      schemaFields={[
        'SupplierModel.legalName',
        'SupplierModel.gstin',
        'SupplierModel.city',
        'SupplierModel.leadTimeDays',
      ]}
      futureIntegrations={['Cloud Firestore Suppliers Collection']}
      primaryAction={{ label: 'Inspect Import Center Shell', to: '/admin/import-center' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminImportCenterPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Ingestion"
      routePattern="/admin/import-center"
      title="Catalogue Import Center Shell"
      description="Architectural shell for future CSV/JSON batch product imports using strict Zod preflight validation, duplicate SKU checks, and safe dry-run previews."
      plannedCapabilities={[
        'Row-by-row Zod schema validation highlighting pricing, GST, or missing slug errors before commit.',
        'Media URL verification and automated Cloudinary ingestion queueing.',
        'Audit log of import batches with rollback-safe draft staging.',
      ]}
      schemaFields={[
        'ProductModel (Zod validation batch)',
        'ProductVariant.sku (uniqueness constraint)',
        'SupplierModel.id (foreign reference)',
      ]}
      futureIntegrations={['Cloud Firestore Batched Writes', 'Cloudinary Asset Ingestion']}
      primaryAction={{ label: 'Inspect Products Shell', to: '/admin/products' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminOrdersPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Fulfillment"
      routePattern="/admin/orders"
      title="Orders Management Shell"
      description="Protected operations shell prepared for real customer orders, GST invoice generation, cancellation workflows, and fulfillment status transitions."
      plannedCapabilities={[
        'Order state machine across Unfulfilled, Packed, Shipped, Delivered, Returned, and Cancelled.',
        'Itemized GST tax breakdown and printable Indian retail tax invoices.',
        'Direct link to payment verification records and courier AWB shipment milestones.',
      ]}
      schemaFields={[
        'OrderModel.orderNumber',
        'OrderModel.trackingToken',
        'OrderModel.paymentStatus',
        'OrderModel.fulfillmentStatus',
        'OrderModel.totalInPaise',
      ]}
      futureIntegrations={[
        'Cloud Firestore Orders Collection',
        'Razorpay Capture Verification',
        'Transactional Order Emails',
      ]}
      primaryAction={{ label: 'Inspect Shipments Shell', to: '/admin/shipments' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminCustomersPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin CRM"
      routePattern="/admin/customers"
      title="Customers Directory Shell"
      description="Protected customer records shell prepared for Firebase Authentication profiles, verified Indian delivery addresses, and order history lookup."
      plannedCapabilities={[
        'Searchable customer registry linked to Firebase Auth UIDs.',
        'Saved delivery addresses with Indian state and pincode formatting.',
        'Privacy-respecting support notes and communication preferences.',
      ]}
      schemaFields={[
        'CustomerModel.authUid',
        'CustomerModel.email',
        'CustomerModel.phone',
        'CustomerAddress.pincode',
      ]}
      futureIntegrations={['Firebase Authentication', 'Cloud Firestore Customers Collection']}
      primaryAction={{ label: 'Inspect Orders Shell', to: '/admin/orders' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminPaymentsPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Finance"
      routePattern="/admin/payments"
      title="Payments & Reconciliation Shell"
      description="Financial operations route prepared for server-verified Razorpay UPI, card, netbanking captures, COD settlements, and refund audits in INR."
      plannedCapabilities={[
        'Transaction ledger keyed by Razorpay order and payment IDs.',
        'Automated webhook signature verification audit trail.',
        'Full and partial refund initiation with status reconciliation.',
      ]}
      schemaFields={[
        'PaymentRecord.gateway',
        'PaymentRecord.gatewayPaymentId',
        'PaymentRecord.amountInPaise',
        'PaymentRecord.method',
        'PaymentRecord.status',
      ]}
      futureIntegrations={[
        'Razorpay Payments & Webhooks (Server-Side Secrets)',
        'Cloud Firestore Payments Ledger',
      ]}
      primaryAction={{ label: 'Inspect Orders Shell', to: '/admin/orders' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminShipmentsPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Logistics"
      routePattern="/admin/shipments"
      title="Shipments & Couriers Shell"
      description="Fulfillment tracking shell prepared for Indian courier dispatch labels, AWB assignment, live webhook updates, and reverse-pickup returns."
      plannedCapabilities={[
        'Courier partner selection and AWB manifest creation.',
        'Live transit milestone synchronization feeding public /track/:token pages.',
        'RTO exception monitoring and return inspection workflows.',
      ]}
      schemaFields={[
        'ShipmentRecord.courierPartner',
        'ShipmentRecord.awbNumber',
        'ShipmentRecord.status',
        'ShipmentRecord.estimatedDeliveryDate',
      ]}
      futureIntegrations={[
        'Indian Courier Aggregator APIs',
        'Notification Templates (SMS / WhatsApp / Email)',
      ]}
      primaryAction={{ label: 'Inspect Public Tracking Shell', to: '/track/sample-order-token' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}

export function AdminReviewsPage() {
  return (
    <RoutePlaceholder
      surfaceLabel="Admin Moderation"
      routePattern="/admin/reviews"
      title="Verified Reviews Moderation Shell"
      description="Moderation queue foundation built strictly for real, verified-purchase customer feedback. Zero synthetic ratings or fabricated reviews are permitted."
      plannedCapabilities={[
        'Verified-order badge enforcement tied to delivered OrderModel records.',
        'Pending / Approved / Rejected moderation workflow with audit logs.',
        'Structured fit and quality feedback signals for merchandising teams.',
      ]}
      schemaFields={[
        'ReviewModel.productId',
        'ReviewModel.verifiedPurchase',
        'ReviewModel.rating',
        'ReviewModel.moderationStatus',
      ]}
      futureIntegrations={['Cloud Firestore Reviews Collection']}
      primaryAction={{ label: 'Inspect Products Shell', to: '/admin/products' }}
      secondaryAction={{ label: 'Admin Overview', to: '/admin' }}
    />
  );
}
