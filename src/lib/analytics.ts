/**
 * VEYORA — Optional Privacy-First Analytics Abstraction (Phase 06)
 *
 * Security & privacy guarantees:
 * - Disabled by default; never activates third-party trackers automatically.
 * - Never accepts or transmits PII (emails, phone numbers, addresses, names, UIDs).
 * - Does NOT emit `purchase` events until a verified test or live payment settlement exists.
 */

export type StorefrontAnalyticsEventName =
  | 'view_item'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'add_to_wishlist'
  | 'begin_checkout';

export interface StorefrontAnalyticsPayload {
  productId?: string;
  sku?: string;
  categorySlug?: string;
  currency?: 'INR';
  value?: number;
  quantity?: number;
  itemCount?: number;
}

export interface AnalyticsSink {
  emit: (eventName: StorefrontAnalyticsEventName, payload: StorefrontAnalyticsPayload) => void;
}

const ALLOWED_PAYLOAD_KEYS: ReadonlySet<string> = new Set([
  'productId',
  'sku',
  'categorySlug',
  'currency',
  'value',
  'quantity',
  'itemCount',
]);

export function sanitizeAnalyticsPayload(
  raw: Record<string, unknown>,
): StorefrontAnalyticsPayload {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!ALLOWED_PAYLOAD_KEYS.has(key)) continue;
    if (typeof value === 'string' || typeof value === 'number') {
      clean[key] = value;
    }
  }
  return clean as StorefrontAnalyticsPayload;
}

export interface AnalyticsConfig {
  enabled: boolean;
  sink?: AnalyticsSink;
}

let activeAnalyticsConfig: AnalyticsConfig = {
  enabled: false,
};

export function configureAnalytics(config: AnalyticsConfig): void {
  activeAnalyticsConfig = config;
}

export function isAnalyticsEnabled(): boolean {
  return activeAnalyticsConfig.enabled && Boolean(activeAnalyticsConfig.sink);
}

export function trackStorefrontEvent(
  eventName: StorefrontAnalyticsEventName,
  payload: StorefrontAnalyticsPayload,
): boolean {
  if (!activeAnalyticsConfig.enabled || !activeAnalyticsConfig.sink) {
    return false;
  }
  const safePayload = sanitizeAnalyticsPayload(payload as Record<string, unknown>);
  activeAnalyticsConfig.sink.emit(eventName, safePayload);
  return true;
}
