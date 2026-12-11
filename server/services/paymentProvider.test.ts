import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHmacSha256Hex,
  isPlaceholderOrInvalidCredential,
  RazorpayPreparedAdapter,
  validatePaymentEnv,
} from './paymentProvider.ts';

test('validatePaymentEnv defaults safely to disabled when PAYMENT_MODE and all Razorpay vars are absent', () => {
  const result = validatePaymentEnv({});
  assert.equal(result.requestedMode, 'disabled');
  assert.equal(result.effectiveMode, 'disabled');
  assert.equal(result.providerConfigured, false);
  assert.equal(result.blockedReason, null);
  assert.deepEqual(result.missingRequiredForTest, []);

  const adapter = new RazorpayPreparedAdapter({});
  const cfg = adapter.getPublicConfig();
  assert.equal(cfg.provider, 'razorpay');
  assert.equal(cfg.paymentMode, 'disabled');
  assert.equal(cfg.providerConfigured, false);
  assert.equal(cfg.testModeEnabled, false);
  assert.equal(cfg.livePaymentsEnabled, false);
  assert.equal(cfg.codEnabled, false);

  assert.equal(
    adapter.verifyPaymentSignature({
      providerOrderId: 'order_123',
      providerPaymentId: 'pay_123',
      providerSignature: 'deadbeef',
    }),
    false,
  );
  assert.equal(
    adapter.verifyWebhookSignature({
      rawBody: '{"event":"payment.captured"}',
      signatureHeader: 'deadbeef',
    }),
    false,
  );
});

test('validatePaymentEnv accepts explicit PAYMENT_MODE=disabled with zero Razorpay credentials', () => {
  const result = validatePaymentEnv({ PAYMENT_MODE: 'disabled' });
  assert.equal(result.requestedMode, 'disabled');
  assert.equal(result.effectiveMode, 'disabled');
  assert.equal(result.providerConfigured, false);
  assert.equal(result.blockedReason, null);
  assert.deepEqual(result.missingRequiredForTest, []);
});

test('validatePaymentEnv explicitly blocks PAYMENT_MODE=live even if credentials are present', () => {
  const result = validatePaymentEnv({
    PAYMENT_MODE: 'live',
    RAZORPAY_TEST_KEY_ID: 'rzp_test_9Kp2Lm8Qx4Vn7R',
    RAZORPAY_TEST_KEY_SECRET: 'sK8vN3pR9xM2qW7tL4zY',
    RAZORPAY_WEBHOOK_SECRET: 'wH5jC9bF2nD6mQ8vR3kP',
  });
  assert.equal(result.requestedMode, 'live');
  assert.equal(result.effectiveMode, 'disabled');
  assert.equal(result.providerConfigured, false);
  assert.equal(result.blockedReason, 'live_mode_unsupported');

  const adapter = new RazorpayPreparedAdapter({
    PAYMENT_MODE: 'live',
    RAZORPAY_TEST_KEY_ID: 'rzp_test_9Kp2Lm8Qx4Vn7R',
    RAZORPAY_TEST_KEY_SECRET: 'sK8vN3pR9xM2qW7tL4zY',
    RAZORPAY_WEBHOOK_SECRET: 'wH5jC9bF2nD6mQ8vR3kP',
  });
  const cfg = adapter.getPublicConfig();
  assert.equal(cfg.paymentMode, 'disabled');
  assert.equal(cfg.livePaymentsEnabled, false);
  assert.equal(cfg.testModeEnabled, false);
});

test('validatePaymentEnv safely blocks unknown PAYMENT_MODE values', () => {
  const result = validatePaymentEnv({ PAYMENT_MODE: 'staging' });
  assert.equal(result.effectiveMode, 'disabled');
  assert.equal(result.providerConfigured, false);
  assert.equal(result.blockedReason, 'invalid_payment_mode');
});

test('validatePaymentEnv requires all three test credentials before activating PAYMENT_MODE=test', () => {
  const missingWebhook = validatePaymentEnv({
    PAYMENT_MODE: 'test',
    RAZORPAY_TEST_KEY_ID: 'rzp_test_9Kp2Lm8Qx4Vn7R',
    RAZORPAY_TEST_KEY_SECRET: 'sK8vN3pR9xM2qW7tL4zY',
  });
  assert.equal(missingWebhook.effectiveMode, 'disabled');
  assert.equal(missingWebhook.providerConfigured, false);
  assert.equal(missingWebhook.blockedReason, 'missing_test_credentials');
  assert.deepEqual(missingWebhook.missingRequiredForTest, ['RAZORPAY_WEBHOOK_SECRET']);

  const missingAll = validatePaymentEnv({ PAYMENT_MODE: 'test' });
  assert.equal(missingAll.effectiveMode, 'disabled');
  assert.equal(missingAll.blockedReason, 'missing_test_credentials');
  assert.deepEqual(missingAll.missingRequiredForTest, [
    'RAZORPAY_TEST_KEY_ID',
    'RAZORPAY_TEST_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
  ]);
});

test('validatePaymentEnv rejects placeholder or dummy credentials in PAYMENT_MODE=test', () => {
  assert.equal(isPlaceholderOrInvalidCredential('rzp_test_placeholder123'), true);
  assert.equal(isPlaceholderOrInvalidCredential('dummy_secret_value_123'), true);
  assert.equal(isPlaceholderOrInvalidCredential('your_webhook_secret_here'), true);
  assert.equal(isPlaceholderOrInvalidCredential('aaaaaaaaaaaa'), true);

  const result = validatePaymentEnv({
    PAYMENT_MODE: 'test',
    RAZORPAY_TEST_KEY_ID: 'rzp_test_placeholder123',
    RAZORPAY_TEST_KEY_SECRET: 'dummy_secret_value_123',
    RAZORPAY_WEBHOOK_SECRET: 'your_webhook_secret_here',
  });
  assert.equal(result.effectiveMode, 'disabled');
  assert.equal(result.providerConfigured, false);
  assert.equal(result.blockedReason, 'invalid_or_placeholder_test_credentials');
});

test('RazorpayPreparedAdapter strictly refuses live Razorpay keys (rzp_live_*)', () => {
  const adapter = new RazorpayPreparedAdapter({
    PAYMENT_MODE: 'test',
    RAZORPAY_TEST_KEY_ID: 'rzp_live_9Kp2Lm8Qx4Vn7R',
    RAZORPAY_TEST_KEY_SECRET: 'sK8vN3pR9xM2qW7tL4zY',
    RAZORPAY_WEBHOOK_SECRET: 'wH5jC9bF2nD6mQ8vR3kP',
  });
  assert.equal(adapter.getValidationResult().blockedReason, 'live_key_rejected');
  const cfg = adapter.getPublicConfig();
  assert.equal(cfg.paymentMode, 'disabled');
  assert.equal(cfg.providerConfigured, false);
  assert.equal(cfg.testModeEnabled, false);
  assert.equal(cfg.livePaymentsEnabled, false);
});

test('RazorpayPreparedAdapter activates test mode only with valid non-placeholder test credentials, verifies HMAC-SHA256, and never leaks secrets', () => {
  const secret = 'sK8vN3pR9xM2qW7tL4zY91';
  const webhookSecret = 'wH5jC9bF2nD6mQ8vR3kP82';
  const adapter = new RazorpayPreparedAdapter({
    PAYMENT_MODE: 'test',
    RAZORPAY_TEST_KEY_ID: 'rzp_test_9Kp2Lm8Qx4Vn7R',
    RAZORPAY_TEST_KEY_SECRET: secret,
    RAZORPAY_WEBHOOK_SECRET: webhookSecret,
  });

  const cfg = adapter.getPublicConfig();
  assert.equal(cfg.paymentMode, 'test');
  assert.equal(cfg.providerConfigured, true);
  assert.equal(cfg.testModeEnabled, true);
  assert.equal(cfg.livePaymentsEnabled, false);
  assert.equal(cfg.codEnabled, false);

  // Confirm no secret value leaks into serialized public config
  const serialized = JSON.stringify(cfg);
  assert.equal(serialized.includes(secret), false);
  assert.equal(serialized.includes(webhookSecret), false);
  assert.equal(serialized.includes('rzp_test_9Kp2Lm8Qx4Vn7R'), false);

  const validSig = computeHmacSha256Hex('order_sandbox_001|pay_sandbox_001', secret);
  assert.equal(
    adapter.verifyPaymentSignature({
      providerOrderId: 'order_sandbox_001',
      providerPaymentId: 'pay_sandbox_001',
      providerSignature: validSig,
    }),
    true,
  );

  // Tampered payment ID must fail
  assert.equal(
    adapter.verifyPaymentSignature({
      providerOrderId: 'order_sandbox_001',
      providerPaymentId: 'pay_sandbox_999',
      providerSignature: validSig,
    }),
    false,
  );

  const rawWebhook = JSON.stringify({ event: 'payment.captured', id: 'evt_1' });
  const validWebhookSig = computeHmacSha256Hex(rawWebhook, webhookSecret);
  assert.equal(
    adapter.verifyWebhookSignature({
      rawBody: rawWebhook,
      signatureHeader: validWebhookSig,
    }),
    true,
  );
  assert.equal(
    adapter.verifyWebhookSignature({
      rawBody: `${rawWebhook} `,
      signatureHeader: validWebhookSig,
    }),
    false,
  );
});
