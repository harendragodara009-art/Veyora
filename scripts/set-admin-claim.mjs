#!/usr/bin/env node
/**
 * VEYORA — Trusted Out-of-Band Firebase Custom Claims Assignment Script
 *
 * SECURITY NOTICE & PREREQUISITES:
 * 1. Run this script ONLY in a trusted operator terminal or Google Cloud Shell
 *    using Application Default Credentials (`gcloud auth application-default login`).
 * 2. NEVER pass passwords, service-account private keys, or JSON key files on the
 *    command line. This script actively rejects secret/credential CLI flags.
 * 3. IAM Prerequisite: The authenticated operator identity MUST hold
 *    `roles/firebaseauth.admin` (Firebase Authentication Admin) on project
 *    `articulate-choir-hlhpf` (requires `firebaseauth.users.get` and
 *    `firebaseauth.users.update`).
 *    NOTE FOR AI STUDIO STARTER TIER PROJECTS:
 *    Google-hosted Starter Tier projects do not allow IAM grants or Admin SDK
 *    user management (`getUserByEmail` / `setCustomUserClaims`) until the project
 *    is upgraded ("grown out") to a standard user-owned Google Cloud project in
 *    Google Cloud Console.
 * 4. The target user must already exist in Firebase Authentication and have a
 *    verified email address (`emailVerified === true`).
 * 5. NEVER expose this logic as an HTTP endpoint or ship it to frontend code.
 *
 * Usage (Google Cloud Shell / Trusted Operator Machine):
 *   node scripts/set-admin-claim.mjs --email=harendragodara007@gmail.com --role=admin --projectId=articulate-choir-hlhpf
 *
 * Supported roles: admin (default) | editor | support | customer
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as defaultInput, stdout as defaultOutput } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export const VALID_ROLES = new Set(['admin', 'editor', 'support', 'customer']);
const ALLOWED_FLAGS = new Set(['email', 'uid', 'role', 'projectId', 'help']);

const FORBIDDEN_FLAG_PATTERNS = [
  /^--?(?:pass(?:word)?|pwd|p)$/i,
  /^--?(?:private[-_]?key|key(?:[-_]?file)?|pem)$/i,
  /^--?(?:service[-_]?account(?:[-_]?key)?|sa[-_]?key)$/i,
  /^--?(?:cred(?:ential)?s?|secret|token|api[-_]?key)$/i,
];

const FORBIDDEN_VALUE_PATTERNS = [
  /BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY/i,
  /"private_key"\s*:/i,
  /\.p12$/i,
  /\.pem$/i,
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class AdminClaimScriptError extends Error {
  constructor(code, message, exitCode = 1) {
    super(message);
    this.name = 'AdminClaimScriptError';
    this.code = code;
    this.exitCode = exitCode;
  }
}

export function resolveDefaultProjectId(configFilePath = path.resolve(__dirname, '..', 'firebase-applet-config.json')) {
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envProjectId && envProjectId !== 'remixed-project-id') {
    return envProjectId;
  }
  if (fs.existsSync(configFilePath)) {
    const cfg = JSON.parse(fs.readFileSync(configFilePath, 'utf-8'));
    if (typeof cfg.projectId === 'string' && cfg.projectId.trim() && cfg.projectId !== 'remixed-project-id') {
      return cfg.projectId.trim();
    }
  }
  return null;
}

/**
 * Strictly parses CLI arguments while refusing passwords, private keys,
 * service-account files, or unexpected flags.
 */
export function parseAndValidateArgs(argv, fallbackProjectId = resolveDefaultProjectId()) {
  const tokens = Array.isArray(argv) ? argv : [];
  const parsed = {};

  for (let i = 0; i < tokens.length; i += 1) {
    const token = String(tokens[i] ?? '').trim();
    if (!token) continue;

    if (token === '-h' || token === '--help') {
      return { help: true };
    }

    const eqIndex = token.indexOf('=');
    const rawFlag = eqIndex !== -1 ? token.slice(0, eqIndex) : token;
    const inlineValue = eqIndex !== -1 ? token.slice(eqIndex + 1) : undefined;

    if (FORBIDDEN_FLAG_PATTERNS.some((pattern) => pattern.test(rawFlag))) {
      throw new AdminClaimScriptError(
        'cli/forbidden-secret-argument',
        `Security policy violation: "${rawFlag}" is forbidden. Never pass passwords, private keys, or service-account credentials on the command line. Authenticate with Application Default Credentials (gcloud auth application-default login) instead.`,
      );
    }

    if (!token.startsWith('--')) {
      throw new AdminClaimScriptError(
        'cli/unexpected-argument',
        `Unexpected positional argument "${token}". Use named flags: --email=<USER_EMAIL> --role=admin --projectId=<PROJECT_ID>.`,
      );
    }

    const key = rawFlag.slice(2).trim();
    if (!ALLOWED_FLAGS.has(key)) {
      throw new AdminClaimScriptError(
        'cli/unknown-flag',
        `Unsupported option "--${key}". Allowed options: --email, --uid, --role, --projectId, --help.`,
      );
    }

    let value = inlineValue;
    if (value === undefined) {
      const next = tokens[i + 1];
      if (!next || String(next).startsWith('-')) {
        throw new AdminClaimScriptError(
          'cli/missing-value',
          `Option "--${key}" requires a value.`,
        );
      }
      value = String(next);
      i += 1;
    }

    const trimmedValue = value.trim();
    if (!trimmedValue) {
      throw new AdminClaimScriptError(
        'cli/empty-value',
        `Option "--${key}" cannot be empty.`,
      );
    }

    if (FORBIDDEN_VALUE_PATTERNS.some((pattern) => pattern.test(trimmedValue))) {
      throw new AdminClaimScriptError(
        'cli/forbidden-secret-value',
        'Security policy violation: private key material cannot be passed as a command-line argument.',
      );
    }

    parsed[key] = trimmedValue;
  }

  const role = (parsed.role ?? 'admin').toLowerCase();
  if (!VALID_ROLES.has(role)) {
    throw new AdminClaimScriptError(
      'cli/invalid-role',
      `Invalid --role "${parsed.role}". Supported roles: admin | editor | support | customer.`,
    );
  }

  if (!parsed.email && !parsed.uid) {
    throw new AdminClaimScriptError(
      'cli/missing-target',
      'Provide either --email=<USER_EMAIL> or --uid=<FIREBASE_UID>.',
    );
  }

  if (parsed.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.email)) {
    throw new AdminClaimScriptError(
      'cli/invalid-email',
      `Invalid email format: "${parsed.email}".`,
    );
  }

  const projectId = parsed.projectId || fallbackProjectId;
  if (!projectId || projectId === 'remixed-project-id') {
    throw new AdminClaimScriptError(
      'cli/missing-project-id',
      'Unable to determine Firebase projectId. Pass --projectId=articulate-choir-hlhpf.',
    );
  }

  return {
    help: false,
    email: parsed.email ? parsed.email.toLowerCase() : null,
    uid: parsed.uid ?? null,
    role,
    projectId,
  };
}

/**
 * Preserves existing custom claims while merging authoritative VEYORA RBAC claims.
 */
export function buildMergedClaims(existingClaims, role) {
  const safeExisting =
    existingClaims && typeof existingClaims === 'object' && !Array.isArray(existingClaims)
      ? { ...existingClaims }
      : {};

  return {
    ...safeExisting,
    role,
    admin: role === 'admin',
  };
}

/**
 * Verifies persisted custom claims returned by a post-write `getUser(uid)` lookup.
 */
export function verifyPersistedClaims(expectedClaims, actualClaims) {
  if (!actualClaims || typeof actualClaims !== 'object') {
    return {
      ok: false,
      reason: 'Firebase Auth returned no custom claims after assignment.',
    };
  }

  for (const [key, expectedValue] of Object.entries(expectedClaims)) {
    if (actualClaims[key] !== expectedValue) {
      return {
        ok: false,
        reason: `Claim mismatch for "${key}": expected ${JSON.stringify(expectedValue)}, received ${JSON.stringify(actualClaims[key])}.`,
      };
    }
  }

  return { ok: true, reason: null };
}

/**
 * Maps raw Firebase Admin SDK / GCP errors to clear operator guidance without leaking credentials.
 */
export function classifyAdminScriptError(err, context = {}) {
  if (err instanceof AdminClaimScriptError) {
    return err;
  }

  const code = typeof err?.code === 'string' ? err.code : '';
  const message = typeof err?.message === 'string' ? err.message : String(err ?? '');
  const lower = `${code} ${message}`.toLowerCase();
  const projectId = context.projectId ?? 'articulate-choir-hlhpf';

  if (code === 'auth/user-not-found' || lower.includes('user-not-found')) {
    return new AdminClaimScriptError(
      'auth/user-not-found',
      `No Firebase Authentication account was found for ${context.email ?? context.uid ?? 'the requested user'} in project "${projectId}". Register the account through the existing VEYORA /register page (or Google Sign-In at /admin/login), verify its email address, and re-run this script.`,
    );
  }

  if (
    lower.includes('could not load the default credentials') ||
    lower.includes('default credentials') ||
    lower.includes('invalid_grant') ||
    code === 'app/invalid-credential'
  ) {
    return new AdminClaimScriptError(
      'auth/adc-unavailable',
      `Application Default Credentials (ADC) are not configured or have expired. Run "gcloud auth application-default login" in Google Cloud Shell or a trusted operator terminal, confirm the active account holds roles/firebaseauth.admin on "${projectId}", and retry.`,
    );
  }

  if (
    code === 'auth/insufficient-permission' ||
    lower.includes('permission_denied') ||
    lower.includes('insufficient permission') ||
    lower.includes('caller does not have permission') ||
    lower.includes('identitytoolkit.googleapis.com') ||
    lower.includes('403')
  ) {
    return new AdminClaimScriptError(
      'iam/insufficient-permissions',
      `Insufficient IAM permissions on Firebase project "${projectId}". Required IAM role: roles/firebaseauth.admin (permissions: firebaseauth.users.get and firebaseauth.users.update). Note: If "${projectId}" is still an AI Studio Starter Tier project, IAM grants and Admin SDK Auth user management are blocked by Google until the project is upgraded ("grown out") to a standard user-owned Google Cloud project in Google Cloud Console.`,
    );
  }

  return new AdminClaimScriptError(
    code || 'admin-claim/unexpected-error',
    `Failed to assign Firebase custom claims: ${message || 'Unexpected error.'}`,
  );
}

async function promptExplicitConfirmation({ expectedPhrase, input, output }) {
  if (typeof input?.isTTY === 'boolean' && !input.isTTY) {
    throw new AdminClaimScriptError(
      'cli/interactive-confirmation-required',
      `Explicit interactive confirmation is required before assigning privileges. Run this script in an interactive terminal (such as Google Cloud Shell) and type "${expectedPhrase}" when prompted.`,
    );
  }

  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(
      `\nType "${expectedPhrase}" to assign these privileges (anything else cancels): `,
    );
    return answer.trim() === expectedPhrase;
  } finally {
    rl.close();
  }
}

export async function runSetAdminClaim({
  argv = process.argv.slice(2),
  authClient = null,
  confirmFn = null,
  log = console.log,
  input = defaultInput,
  output = defaultOutput,
} = {}) {
  const options = parseAndValidateArgs(argv);

  if (options.help) {
    log(
      [
        'VEYORA — Trusted Firebase Custom Claims Assignment Script',
        '',
        'Usage:',
        '  node scripts/set-admin-claim.mjs --email=harendragodara007@gmail.com --role=admin --projectId=articulate-choir-hlhpf',
        '',
        'Options:',
        '  --email=<EMAIL>        Existing verified Firebase Auth user email',
        '  --uid=<UID>            Existing verified Firebase Auth UID',
        '  --role=<ROLE>          admin (default) | editor | support | customer',
        '  --projectId=<ID>       Firebase project ID (defaults to firebase-applet-config.json)',
        '  --help                 Show usage information',
        '',
        'Security:',
        '  Uses Application Default Credentials only. Passwords and private keys are rejected.',
      ].join('\n'),
    );
    return { status: 'help' };
  }

  const auth =
    authClient ??
    getAuth(
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            credential: applicationDefault(),
            projectId: options.projectId,
          }),
    );

  let userRecord;
  try {
    userRecord = options.uid
      ? await auth.getUser(options.uid)
      : await auth.getUserByEmail(options.email);
  } catch (err) {
    throw classifyAdminScriptError(err, options);
  }

  if (
    options.email &&
    typeof userRecord.email === 'string' &&
    userRecord.email.trim().toLowerCase() !== options.email
  ) {
    throw new AdminClaimScriptError(
      'auth/email-mismatch',
      `Resolved Firebase user email (${userRecord.email}) does not match requested email (${options.email}). Aborting.`,
    );
  }

  if (userRecord.disabled) {
    throw new AdminClaimScriptError(
      'auth/user-disabled',
      `Target account ${userRecord.email ?? userRecord.uid} (UID: ${userRecord.uid}) is disabled in Firebase Authentication. Re-enable it before assigning claims.`,
    );
  }

  // Strictly enforce verified email before granting administrative privileges
  if (!userRecord.emailVerified) {
    throw new AdminClaimScriptError(
      'auth/email-unverified',
      `Refusing to assign "${options.role}" claim to ${userRecord.email ?? userRecord.uid} (UID: ${userRecord.uid}): emailVerified is false. Verify this email address in Firebase Authentication first (VEYORA backend middleware and Firestore rules require email_verified == true).`,
    );
  }

  const existingClaims =
    userRecord.customClaims && typeof userRecord.customClaims === 'object'
      ? userRecord.customClaims
      : {};
  const nextClaims = buildMergedClaims(existingClaims, options.role);

  // Print target account details BEFORE requesting confirmation or mutating claims
  log('\n=== VEYORA Admin Claim Assignment Preview ===');
  log(`Firebase Project ID : ${options.projectId}`);
  log(`Target Email        : ${userRecord.email ?? '(none)'}`);
  log(`Target UID          : ${userRecord.uid}`);
  log(`Email Verified      : ${userRecord.emailVerified}`);
  log(`Existing Claims     : ${JSON.stringify(existingClaims)}`);
  log(`Proposed Claims     : ${JSON.stringify(nextClaims)}`);

  const expectedPhrase = options.role === 'admin' ? 'ASSIGN ADMIN' : `ASSIGN ${options.role.toUpperCase()}`;
  const confirmed = confirmFn
    ? await confirmFn({
        expectedPhrase,
        projectId: options.projectId,
        email: userRecord.email ?? null,
        uid: userRecord.uid,
        existingClaims,
        nextClaims,
      })
    : await promptExplicitConfirmation({ expectedPhrase, input, output });

  if (!confirmed) {
    throw new AdminClaimScriptError(
      'cli/confirmation-declined',
      'Confirmation not granted. Aborted without modifying any Firebase Custom Claims.',
      2,
    );
  }

  try {
    await auth.setCustomUserClaims(userRecord.uid, nextClaims);
    const verifiedUser = await auth.getUser(userRecord.uid);
    const verification = verifyPersistedClaims(nextClaims, verifiedUser.customClaims);
    if (!verification.ok) {
      throw new AdminClaimScriptError(
        'auth/claim-verification-failed',
        `Post-assignment verification failed for UID ${userRecord.uid}: ${verification.reason}`,
      );
    }

    const summary = {
      status: 'verified',
      projectId: options.projectId,
      uid: verifiedUser.uid,
      email: verifiedUser.email ?? null,
      emailVerified: verifiedUser.emailVerified,
      verifiedCustomClaims: verifiedUser.customClaims,
      nextStep:
        'Sign out of VEYORA completely and sign back in at /admin/login to obtain a fresh Firebase ID token containing the verified admin claim.',
    };

    log('\n=== Verified Custom Claim Assignment ===');
    log(JSON.stringify(summary, null, 2));
    return summary;
  } catch (err) {
    throw classifyAdminScriptError(err, options);
  }
}

const isMainModule =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  runSetAdminClaim().catch((err) => {
    const classified = classifyAdminScriptError(err);
    console.error(`\n[${classified.code}] ${classified.message}`);
    process.exit(classified.exitCode ?? 1);
  });
}
