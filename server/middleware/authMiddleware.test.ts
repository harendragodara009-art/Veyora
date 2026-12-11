import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { createAdminRouter } from '../routes/admin';
import { createConfigRouter } from '../routes/config';
import { defaultStorefrontConfig } from '../../src/config';
import type { DecodedTokenMinimal, TokenVerifierFn } from './verifyFirebaseToken';

const FAKE_JWT_FORMAT = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.signature123';

async function withTestServer(
  verifier: TokenVerifierFn,
  run: (baseUrl: string) => Promise<void>,
) {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', createAdminRouter(verifier));
  app.use('/api/config', createConfigRouter(verifier));

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('protected admin and config write routes reject missing or invalid Bearer tokens with 401', async () => {
  const rejectingVerifier: TokenVerifierFn = async () => {
    throw new Error('Invalid token');
  };

  await withTestServer(rejectingVerifier, async (baseUrl) => {
    const noAuth = await fetch(`${baseUrl}/api/admin/status`);
    assert.equal(noAuth.status, 401);

    const badToken = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Authorization: `Bearer ${FAKE_JWT_FORMAT}` },
    });
    assert.equal(badToken.status, 401);

    const writeNoAuth = await fetch(`${baseUrl}/api/config/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(defaultStorefrontConfig),
    });
    assert.equal(writeNoAuth.status, 401);

    // Public config endpoint remains accessible without auth and exposes zero private admin fields
    const publicRes = await fetch(`${baseUrl}/api/config/public`);
    assert.equal(publicRes.status, 200);
    const publicBody = (await publicRes.json()) as {
      documents: {
        storefront: Record<string, unknown>;
        navigation: Record<string, unknown>;
        seo: Record<string, unknown>;
      };
    };
    assert.ok(publicBody.documents.storefront);
    assert.ok(publicBody.documents.navigation);
    assert.ok(publicBody.documents.seo);
    assert.equal('integrations' in publicBody.documents.storefront, false);
    assert.equal('adminGroups' in publicBody.documents.navigation, false);
    assert.equal(JSON.stringify(publicBody).includes('adminGroups'), false);
    assert.equal(JSON.stringify(publicBody).includes('envKeys'), false);
  });
});

test('authenticated customer and unverified admin are rejected with 403 on admin and config write endpoints', async () => {
  const tokenMap: Record<string, DecodedTokenMinimal> = {
    'aaa.bbb.customer': {
      uid: 'cust_123',
      email: 'customer@example.com',
      email_verified: true,
      role: 'customer',
    },
    'aaa.bbb.unverified': {
      uid: 'admin_unverified',
      email: 'unverified@example.com',
      email_verified: false,
      role: 'admin',
      admin: true,
    },
    'aaa.bbb.support': {
      uid: 'supp_123',
      email: 'support@example.com',
      email_verified: true,
      role: 'support',
    },
  };

  const verifier: TokenVerifierFn = async (token) => {
    const found = tokenMap[token];
    if (!found) throw new Error('Unknown token');
    return found;
  };

  await withTestServer(verifier, async (baseUrl) => {
    // Customer can query /session to learn they are customer, but gets 403 on /status & /config/validate
    const custSession = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Authorization: 'Bearer aaa.bbb.customer' },
    });
    assert.equal(custSession.status, 200);
    const custSessionBody = (await custSession.json()) as {
      session: { role: string; canAccessAdmin: boolean; canWriteConfig: boolean };
    };
    assert.equal(custSessionBody.session.role, 'customer');
    assert.equal(custSessionBody.session.canAccessAdmin, false);
    assert.equal(custSessionBody.session.canWriteConfig, false);

    // Client-forged privilege headers cannot elevate a customer session
    const custSpoofedStatus = await fetch(`${baseUrl}/api/admin/status?role=admin&isAdmin=true`, {
      headers: {
        Authorization: 'Bearer aaa.bbb.customer',
        'X-User-Role': 'admin',
        'X-Is-Admin': 'true',
      },
    });
    assert.equal(custSpoofedStatus.status, 403);

    const custConfigWrite = await fetch(`${baseUrl}/api/config/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer aaa.bbb.customer',
      },
      body: JSON.stringify(defaultStorefrontConfig),
    });
    assert.equal(custConfigWrite.status, 403);

    // Unverified email admin is rejected with 403 on both /status and /config/validate
    const unverifiedStatus = await fetch(`${baseUrl}/api/admin/status`, {
      headers: { Authorization: 'Bearer aaa.bbb.unverified' },
    });
    assert.equal(unverifiedStatus.status, 403);

    const unverifiedConfigWrite = await fetch(`${baseUrl}/api/config/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer aaa.bbb.unverified',
      },
      body: JSON.stringify(defaultStorefrontConfig),
    });
    assert.equal(unverifiedConfigWrite.status, 403);

    // Support can read /api/admin/status (200) but CANNOT write config (403) or view strict /roles (403)
    const supportStatus = await fetch(`${baseUrl}/api/admin/status`, {
      headers: { Authorization: 'Bearer aaa.bbb.support' },
    });
    assert.equal(supportStatus.status, 200);

    const supportConfigWrite = await fetch(`${baseUrl}/api/config/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer aaa.bbb.support',
      },
      body: JSON.stringify(defaultStorefrontConfig),
    });
    assert.equal(supportConfigWrite.status, 403);
  });
});

test('verified editor and admin claims succeed on authorized endpoints and reject invalid config payloads with 400', async () => {
  const tokenMap: Record<string, DecodedTokenMinimal> = {
    'aaa.bbb.editor': {
      uid: 'editor_123',
      email: 'editor@example.com',
      email_verified: true,
      role: 'editor',
    },
    'aaa.bbb.admin': {
      uid: 'admin_123',
      email: 'admin@example.com',
      email_verified: true,
      role: 'admin',
      admin: true,
    },
  };

  const verifier: TokenVerifierFn = async (token) => {
    const found = tokenMap[token];
    if (!found) throw new Error('Unknown token');
    return found;
  };

  await withTestServer(verifier, async (baseUrl) => {
    // Editor can validate valid config (200) but cannot access strict admin-only /roles (403)
    const editorConfig = await fetch(`${baseUrl}/api/config/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer aaa.bbb.editor',
      },
      body: JSON.stringify(defaultStorefrontConfig),
    });
    assert.equal(editorConfig.status, 200);

    const editorRoles = await fetch(`${baseUrl}/api/admin/roles`, {
      headers: { Authorization: 'Bearer aaa.bbb.editor' },
    });
    assert.equal(editorRoles.status, 403);

    // Admin can access /roles (200)
    const adminRoles = await fetch(`${baseUrl}/api/admin/roles`, {
      headers: { Authorization: 'Bearer aaa.bbb.admin' },
    });
    assert.equal(adminRoles.status, 200);

    // Invalid config payload is rejected with 400 even for verified admin
    const invalidPayload = await fetch(`${baseUrl}/api/config/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer aaa.bbb.admin',
      },
      body: JSON.stringify({ brand: { name: '' } }),
    });
    assert.equal(invalidPayload.status, 400);
  });
});
