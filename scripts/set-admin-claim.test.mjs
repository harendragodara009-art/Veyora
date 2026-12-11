import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdminClaimScriptError,
  buildMergedClaims,
  classifyAdminScriptError,
  parseAndValidateArgs,
  runSetAdminClaim,
  verifyPersistedClaims,
} from './set-admin-claim.mjs';

test('parseAndValidateArgs rejects passwords, private keys, service-account flags, and unknown options', () => {
  const forbiddenCases = [
    ['--email=harendragodara007@gmail.com', '--password=secret'],
    ['--email=harendragodara007@gmail.com', '-p', 'secret'],
    ['--email=harendragodara007@gmail.com', '--service-account=/tmp/sa.json'],
    ['--email=harendragodara007@gmail.com', '--private-key=-----BEGIN PRIVATE KEY-----'],
    ['--email=harendragodara007@gmail.com', '--credentials=/tmp/key.json'],
    ['--email=harendragodara007@gmail.com', '--unknown=123'],
    ['--uid=-----BEGIN PRIVATE KEY-----'],
  ];

  for (const argv of forbiddenCases) {
    assert.throws(
      () => parseAndValidateArgs(argv, 'articulate-choir-hlhpf'),
      (err) => err instanceof AdminClaimScriptError,
      `Expected rejection for argv: ${argv.join(' ')}`,
    );
  }
});

test('parseAndValidateArgs accepts exact admin email with default admin role and projectId', () => {
  const parsed = parseAndValidateArgs(
    ['--email=harendragodara007@gmail.com', '--role=admin'],
    'articulate-choir-hlhpf',
  );
  assert.equal(parsed.help, false);
  assert.equal(parsed.email, 'harendragodara007@gmail.com');
  assert.equal(parsed.role, 'admin');
  assert.equal(parsed.projectId, 'articulate-choir-hlhpf');
});

test('buildMergedClaims preserves unrelated existing claims and merges admin: true', () => {
  const merged = buildMergedClaims({ tier: 'founder', region: 'IN' }, 'admin');
  assert.deepEqual(merged, {
    tier: 'founder',
    region: 'IN',
    role: 'admin',
    admin: true,
  });

  const verification = verifyPersistedClaims(merged, { ...merged });
  assert.equal(verification.ok, true);
});

test('runSetAdminClaim refuses unverified accounts without calling setCustomUserClaims', async () => {
  let setCalled = false;
  const mockAuth = {
    async getUserByEmail(email) {
      return {
        uid: 'uid-unverified-001',
        email,
        emailVerified: false,
        disabled: false,
        customClaims: {},
      };
    },
    async setCustomUserClaims() {
      setCalled = true;
    },
    async getUser() {
      throw new Error('Should not be called');
    },
  };

  await assert.rejects(
    () =>
      runSetAdminClaim({
        argv: ['--email=harendragodara007@gmail.com', '--role=admin', '--projectId=articulate-choir-hlhpf'],
        authClient: mockAuth,
        confirmFn: async () => true,
        log: () => {},
      }),
    (err) => err instanceof AdminClaimScriptError && err.code === 'auth/email-unverified',
  );
  assert.equal(setCalled, false);
});

test('runSetAdminClaim prints target email and UID before confirmation and aborts cleanly if declined', async () => {
  const logs = [];
  let setCalled = false;
  const mockAuth = {
    async getUserByEmail(email) {
      return {
        uid: 'uid-operator-777',
        email,
        emailVerified: true,
        disabled: false,
        customClaims: { department: 'operations' },
      };
    },
    async setCustomUserClaims() {
      setCalled = true;
    },
    async getUser() {
      throw new Error('Should not be called');
    },
  };

  await assert.rejects(
    () =>
      runSetAdminClaim({
        argv: ['--email=harendragodara007@gmail.com', '--role=admin', '--projectId=articulate-choir-hlhpf'],
        authClient: mockAuth,
        confirmFn: async (preview) => {
          assert.equal(preview.email, 'harendragodara007@gmail.com');
          assert.equal(preview.uid, 'uid-operator-777');
          assert.equal(preview.expectedPhrase, 'ASSIGN ADMIN');
          // Verify preview output already printed target email & UID before confirmation
          const combined = logs.join('\n');
          assert.ok(combined.includes('harendragodara007@gmail.com'));
          assert.ok(combined.includes('uid-operator-777'));
          return false;
        },
        log: (line) => logs.push(String(line)),
      }),
    (err) => err instanceof AdminClaimScriptError && err.code === 'cli/confirmation-declined',
  );
  assert.equal(setCalled, false);
});

test('runSetAdminClaim merges claims, writes once after confirmation, and verifies persisted claims via getUser', async () => {
  let storedClaims = { department: 'operations' };
  let writeCount = 0;
  let verifyReadCount = 0;

  const mockAuth = {
    async getUserByEmail(email) {
      return {
        uid: 'uid-operator-777',
        email,
        emailVerified: true,
        disabled: false,
        customClaims: { ...storedClaims },
      };
    },
    async setCustomUserClaims(uid, claims) {
      assert.equal(uid, 'uid-operator-777');
      writeCount += 1;
      storedClaims = { ...claims };
    },
    async getUser(uid) {
      assert.equal(uid, 'uid-operator-777');
      verifyReadCount += 1;
      return {
        uid,
        email: 'harendragodara007@gmail.com',
        emailVerified: true,
        disabled: false,
        customClaims: { ...storedClaims },
      };
    },
  };

  const result = await runSetAdminClaim({
    argv: ['--email=harendragodara007@gmail.com', '--role=admin', '--projectId=articulate-choir-hlhpf'],
    authClient: mockAuth,
    confirmFn: async () => true,
    log: () => {},
  });

  assert.equal(writeCount, 1);
  assert.equal(verifyReadCount, 1);
  assert.equal(result.status, 'verified');
  assert.deepEqual(result.verifiedCustomClaims, {
    department: 'operations',
    role: 'admin',
    admin: true,
  });
});

test('classifyAdminScriptError produces clear IAM / Starter Tier and user-not-found diagnostics', () => {
  const iamErr = classifyAdminScriptError(
    { code: 'auth/insufficient-permission', message: '7 PERMISSION_DENIED' },
    { projectId: 'articulate-choir-hlhpf' },
  );
  assert.equal(iamErr.code, 'iam/insufficient-permissions');
  assert.ok(iamErr.message.includes('roles/firebaseauth.admin'));
  assert.ok(iamErr.message.includes('Starter Tier'));

  const missingUserErr = classifyAdminScriptError(
    { code: 'auth/user-not-found', message: 'No user record' },
    { email: 'harendragodara007@gmail.com', projectId: 'articulate-choir-hlhpf' },
  );
  assert.equal(missingUserErr.code, 'auth/user-not-found');
  assert.ok(missingUserErr.message.includes('/register'));
});
