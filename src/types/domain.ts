/**
 * VEYORA — Future-Ready Domain Models (Phase 01 Foundation)
 *
 * Typed contracts designed for upcoming phases (Firestore collections,
 * Admin CMS editors, Cloudinary media pipelines, Razorpay payments,
 * and Indian logistics/courier workflows).
 *
 * No live database connections or mock business records are created in Phase 01.
 */

export type CurrencyCode = 'INR';

export type LifecycleStatus = 'draft' | 'active' | 'archived';

export interface MediaAsset {
  id: string;
  url: string;
  alt: string;
  kind: 'image' | 'video' | 'svg';
  width?: number;
  height?: number;
  aspectRatio?: string;
  cloudinaryPublicId?: string;
}

export interface ProductVariant {
  id: string;
  sku: string;
  title: string;
  attributes: Record<string, string>;
  priceInPaise: number;
  compareAtPriceInPaise?: number;
  inventoryCount: number;
  weightGrams?: number;
  barcode?: string;
}

export interface ProductModel {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  categoryId: string;
  subcategoryIds: string[];
  supplierId?: string;
  mediaGallery: MediaAsset[];
  variants: ProductVariant[];
  currency: CurrencyCode;
  gstRatePercent: number;
  hsnCode?: string;
  seoTitle?: string;
  seoDescription?: string;
  status: LifecycleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryModel {
  id: string;
  slug: string;
  name: string;
  description: string;
  parentId: string | null;
  displayOrder: number;
  heroMedia?: MediaAsset;
  launchWave: 'phase-launch' | 'expansion-wave-1' | 'expansion-wave-2';
  seoTitle?: string;
  seoDescription?: string;
  isVisible: boolean;
}

export interface SupplierModel {
  id: string;
  legalName: string;
  displayName: string;
  gstin?: string;
  city: string;
  state: string;
  contactEmail: string;
  contactPhone: string;
  leadTimeDays: number;
  status: LifecycleStatus;
}

export interface CustomerAddress {
  id: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  country: 'IN';
}

export interface CustomerModel {
  id: string;
  authUid?: string;
  fullName: string;
  email: string;
  phone?: string;
  addresses: CustomerAddress[];
  createdAt: string;
}

export interface OrderLineItem {
  productId: string;
  variantId: string;
  sku: string;
  title: string;
  quantity: number;
  unitPriceInPaise: number;
  taxAmountInPaise: number;
}

export interface OrderModel {
  id: string;
  orderNumber: string;
  trackingToken: string;
  customerId: string;
  items: OrderLineItem[];
  subtotalInPaise: number;
  shippingInPaise: number;
  taxInPaise: number;
  discountInPaise: number;
  totalInPaise: number;
  currency: CurrencyCode;
  paymentStatus: 'pending' | 'authorized' | 'captured' | 'refunded' | 'failed';
  fulfillmentStatus: 'unfulfilled' | 'packed' | 'shipped' | 'delivered' | 'returned' | 'cancelled';
  shippingAddress: CustomerAddress;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  gateway: 'razorpay' | 'cod';
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  amountInPaise: number;
  currency: CurrencyCode;
  method?: 'upi' | 'card' | 'netbanking' | 'wallet' | 'cod';
  status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
  createdAt: string;
}

export interface ShipmentRecord {
  id: string;
  orderId: string;
  courierPartner: string;
  awbNumber?: string;
  trackingUrl?: string;
  status: 'label_created' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'rto';
  estimatedDeliveryDate?: string;
  updatedAt: string;
}

export interface ReviewModel {
  id: string;
  productId: string;
  customerId: string;
  verifiedPurchase: boolean;
  rating: 1 | 2 | 3 | 4 | 5;
  headline: string;
  body: string;
  moderationStatus: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface PromotionalCampaign {
  id: string;
  code: string;
  title: string;
  discountType: 'percentage' | 'fixed_paise' | 'free_shipping';
  discountValue: number;
  minimumOrderInPaise?: number;
  startsAt: string;
  endsAt?: string;
  isActive: boolean;
}

export interface NotificationTemplate {
  id: string;
  eventKey:
    | 'order.confirmed'
    | 'order.shipped'
    | 'order.delivered'
    | 'return.initiated'
    | 'payment.receipt';
  channel: 'email' | 'sms' | 'whatsapp';
  subject: string;
  bodyTemplate: string;
  enabled: boolean;
}
