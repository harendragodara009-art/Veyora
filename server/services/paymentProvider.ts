import crypto from 'node:crypto';
import type { PaymentMode, PaymentPublicConfig } from '../../src/schemas/commerce.schema.ts';

/**
 * VEYORA — Modular Payment Provider Abstraction (Phase 06: Disabled by Default, Conditional Test-Only)
 *
 * Security & operational invariants:
 * - Default state is strictly `disabled` when PAYMENT_MODE is omitted, empty, or "disabled".
 * - When `PAYMENT_MODE="disabled"`, zero Razorpay credentials are required and startup succeeds cleanly.
 * - `PAYMENT_MODE="test"` requires valid, non-placeholder RAZORPAY_TEST_KEY_ID (`rzp_test_*`),
 *   RAZORPAY_TEST_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET before activating the test adapter.
 * - `PAYMENT_MODE="live"` and live Razorpay keys (`rzp_live_*`) are unsupported and explicitly blocked.
 * - Payment secrets stay strictly server-side in `process.env`, never logged or exposed.
 * - Payment & webhook signatures are verified with HMAC-SHA256 + `crypto.timingSafeEqual`.
 * - Never trusts browser success callbacks as proof of payment.
 * - Does not store card numbers, CVV, UPI PINs, or payment credentials.
 */

export interface PaymentProviderEnv {
  PAYMENT_MODE?: string;
  RAZORPAY_TEST_KEY_ID?: string;
  RAZORPAY_TEST_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
}

export type PaymentEnvBlockReason =
  | 'live_mode_unsupported'
  | 'live_key_rejected'
  | 'invalid_payment_mode'
  | 'missing_test_credentials'
  | 'invalid_or_placeholder_test_credentials'
  | null;

export interface PaymentEnvValidationResult {
  requestedMode: string;
  effectiveMode: PaymentMode;
  providerConfigured: boolean;
  blockedReason: PaymentEnvBlockReason;
  missingRequiredForTest: Array<
    'RAZORPAY_TEST_KEY_ID' | 'RAZORPAY_TEST_KEY_SECRET' | 'RAZORPAY_WEBHOOK_SECRET'
  >;
  statusMessage: string;
}

export interface PaymentSignatureVerificationInput {
  providerOrderId: string;
  providerPaymentId: string;
  providerSignature: string;
}

export interface WebhookSignatureVerificationInput {
  rawBody: string;
  signatureHeader: string;
}

export interface PaymentProviderAdapter {
  readonly providerName: 'razorpay';
  getPublicConfig(): PaymentPublicConfig;
  getValidationResult(): PaymentEnvValidationResult;
  verifyPaymentSignature(input: PaymentSignatureVerificationInput): boolean;
  verifyWebhookSignature(input: WebhookSignatureVerificationInput): boolean;
}

const PLACEHOLDER_PATTERNS: RegExp[] = [
  /placeholder/i,
  /dummy/i,
  /changeme/i,
  /replace[_-]?me/i,
  /your[_-]?/i,
  /example/i,
  /fake/i,
  /xxxx/i,
  /todo/i,
  /my[_-]?razorpay/i,
  /insert[_-]?/i,
  /^(null|none|unset|undefined|n\/a|na)$/i,
];

export function isPlaceholderOrInvalidCredential(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/\s/.test(trimmed)) return true;
  if (PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed))) return true;
  // Reject trivial repeated-character strings like "aaaaaaaaaaaa" or "000000000000"
  if (/^(.)\1{5,}$/.test(trimmed)) return true;
  return false;
}

/**
 * Conditionally validates payment environment variables without ever exposing secret values:
 * - `disabled` (or omitted/empty): valid; requires zero Razorpay credentials.
 * - `test`: requires valid, non-placeholder RAZORPAY_TEST_KEY_ID (`rzp_test_*`),
 *   RAZORPAY_TEST_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET before activating test mode.
 * - `live` (or any unknown value): unsupported and explicitly blocked (`effectiveMode: 'disabled'`).
 */
export function validatePaymentEnv(env: PaymentProviderEnv = {}): PaymentEnvValidationResult {
  const rawMode = (env.PAYMENT_MODE ?? '').trim().toLowerCase();
  const requestedMode = rawMode === '' ? 'disabled' : rawMode;
  const keyId = (env.RAZORPAY_TEST_KEY_ID ?? '').trim();
  const keySecret = (env.RAZORPAY_TEST_KEY_SECRET ?? '').trim();
  const webhookSecret = (env.RAZORPAY_WEBHOOK_SECRET ?? '').trim();

  // Hard rail 1: Explicitly block live payment mode
  if (requestedMode === 'live') {
    return {
      requestedMode,
      effectiveMode: 'disabled',
      providerConfigured: false,
      blockedReason: 'live_mode_unsupported',
      missingRequiredForTest: [],
      statusMessage:
        'Live payment mode (PAYMENT_MODE=live) is unsupported and explicitly blocked in Phase 06. Online payments remain disabled.',
    };
  }

  // Hard rail 2: Default/disabled mode requires zero Razorpay credentials
  if (requestedMode === 'disabled') {
    return {
      requestedMode: 'disabled',
      effectiveMode: 'disabled',
      providerConfigured: false,
      blockedReason: null,
      missingRequiredForTest: [],
      statusMessage:
        'Online payments are disabled by default (PAYMENT_MODE=disabled). Checkout quote preparation operates normally without Razorpay credentials.',
    };
  }

  // Hard rail 3: Reject any unknown/unsupported PAYMENT_MODE value
  if (requestedMode !== 'test') {
    return {
      requestedMode,
      effectiveMode: 'disabled',
      providerConfigured: false,
      blockedReason: 'invalid_payment_mode',
      missingRequiredForTest: [],
      statusMessage:
        'Unsupported PAYMENT_MODE value detected. Payment processing remains disabled; only "disabled" (default) or "test" with valid sandbox credentials is supported.',
    };
  }

  // Hard rail 4: Explicitly refuse live Razorpay keys even when PAYMENT_MODE="test"
  if (keyId.toLowerCase().startsWith('rzp_live_')) {
    return {
      requestedMode: 'test',
      effectiveMode: 'disabled',
      providerConfigured: false,
      blockedReason: 'live_key_rejected',
      missingRequiredForTest: [],
      statusMessage:
        'Payment processing is disabled. Live Razorpay keys (rzp_live_*) are explicitly blocked in Phase 06; only isolated test-mode credentials are permitted.',
    };
  }

  // Conditional validation for PAYMENT_MODE="test": all three test credentials are required
  const missingRequiredForTest: PaymentEnvValidationResult['missingRequiredForTest'] = [];
  if (!keyId) missingRequiredForTest.push('RAZORPAY_TEST_KEY_ID');
  if (!keySecret) missingRequiredForTest.push('RAZORPAY_TEST_KEY_SECRET');
  if (!webhookSecret) missingRequiredForTest.push('RAZORPAY_WEBHOOK_SECRET');

  if (missingRequiredForTest.length > 0) {
    return {
      requestedMode: 'test',
      effectiveMode: 'disabled',
      providerConfigured: false,
      blockedReason: 'missing_test_credentials',
      missingRequiredForTest,
      statusMessage:
        'Razorpay test mode was requested, but required test credentials are absent. Payment processing remains safely disabled.',
    };
  }

  const keyIdSuffix = keyId.startsWith('rzp_test_') ? keyId.slice('rzp_test_'.length) : '';
  const hasValidKeyId =
    keyId.startsWith('rzp_test_') &&
    keyId.length >= 14 &&
    /^[a-zA-Z0-9]+$/.test(keyIdSuffix) &&
    !isPlaceholderOrInvalidCredential(keyId) &&
    !isPlaceholderOrInvalidCredential(keyIdSuffix);
  const hasValidKeySecret =
    keySecret.length >= 12 && !isPlaceholderOrInvalidCredential(keySecret);
  const hasValidWebhookSecret =
    webhookSecret.length >= 12 && !isPlaceholderOrInvalidCredential(webhookSecret);

  if (!hasValidKeyId || !hasValidKeySecret || !hasValidWebhookSecret) {
    return {
      requestedMode: 'test',
      effectiveMode: 'disabled',
      providerConfigured: false,
      blockedReason: 'invalid_or_placeholder_test_credentials',
      missingRequiredForTest: [],
      statusMessage:
        'Razorpay test mode remains disabled because one or more test credentials are invalid or appear to be placeholder values.',
    };
  }

  return {
    requestedMode: 'test',
    effectiveMode: 'test',
    providerConfigured: true,
    blockedReason: null,
    missingRequiredForTest: [],
    statusMessage:
      'Razorpay test-mode adapter is configured for isolated sandbox verification only. Live payments, real settlements, and COD remain disabled.',
  };
}

export function timingSafeHexEquals(expectedHex: string, providedHex: string): boolean {
  const a = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(providedHex.trim().toLowerCase(), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeHmacSha256Hex(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

export class RazorpayPreparedAdapter implements PaymentProviderAdapter {
  readonly providerName = 'razorpay' as const;
  private readonly validation: PaymentEnvValidationResult;
  private readonly testKeySecret: string;
  private readonly webhookSecret: string;

  constructor(env: PaymentProviderEnv = process.env) {
    this.validation = validatePaymentEnv(env);
    if (this.validation.effectiveMode === 'test' && this.validation.providerConfigured) {
      this.testKeySecret = (env.RAZORPAY_TEST_KEY_SECRET ?? '').trim();
      this.webhookSecret = (env.RAZORPAY_WEBHOOK_SECRET ?? '').trim();
    } else {
      this.testKeySecret = '';
      this.webhookSecret = '';
    }
  }

  getValidationResult(): PaymentEnvValidationResult {
    return {
      ...this.validation,
      missingRequiredForTest: [...this.validation.missingRequiredForTest],
    };
  }

  getPublicConfig(): PaymentPublicConfig {
    const testActive =
      this.validation.effectiveMode === 'test' && this.validation.providerConfigured;
    return {
      provider: 'razorpay',
      paymentMode: testActive ? 'test' : 'disabled',
      providerConfigured: testActive,
      testModeEnabled: testActive,
      livePaymentsEnabled: false,
      codEnabled: false,
      statusMessage: this.validation.statusMessage,
    };
  }

  /**
   * Verifies Razorpay checkout signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret).
   * Always returns false when test credentials are unconfigured or mode is disabled.
   */
  verifyPaymentSignature(input: PaymentSignatureVerificationInput): boolean {
    if (this.validation.effectiveMode !== 'test' || !this.testKeySecret) {
      return false;
    }
    if (!input.providerOrderId || !input.providerPaymentId || !input.providerSignature) {
      return false;
    }
    const payload = `${input.providerOrderId}|${input.providerPaymentId}`;
    const expected = computeHmacSha256Hex(payload, this.testKeySecret);
    return timingSafeHexEquals(expected, input.providerSignature);
  }

  /**
   * Verifies Razorpay webhook signature independently using RAZORPAY_WEBHOOK_SECRET.
   */
  verifyWebhookSignature(input: WebhookSignatureVerificationInput): boolean {
    if (this.validation.effectiveMode !== 'test' || !this.webhookSecret) {
      return false;
    }
    if (!input.rawBody || !input.signatureHeader) {
      return false;
    }
    const expected = computeHmacSha256Hex(input.rawBody, this.webhookSecret);
    return timingSafeHexEquals(expected, input.signatureHeader);
  }
}

export function createDefaultPaymentAdapter(
  env: PaymentProviderEnv = process.env,
): PaymentProviderAdapter {
  return new RazorpayPreparedAdapter(env);
}
