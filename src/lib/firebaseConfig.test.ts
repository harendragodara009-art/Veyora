import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateFirebaseClientConfig } from './firebaseConfig';

test('provisioned firebase-applet-config.json passes validation with non-default database ID', () => {
  const raw = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8'),
  );
  const res = validateFirebaseClientConfig(raw);
  assert.equal(res.valid, true);
  assert.ok(res.config);
  assert.ok(res.config.projectId.length > 0);
  assert.notEqual(res.config.projectId, 'remixed-project-id');
  assert.ok(res.config.firestoreDatabaseId.length > 0);
  assert.equal(res.googleSignInConfigured, true);
});

test('validateFirebaseClientConfig rejects remix placeholder values and missing keys', () => {
  const placeholder = validateFirebaseClientConfig({
    projectId: 'remixed-project-id',
    appId: '1:123:web:abc',
    apiKey: 'test-key',
    authDomain: 'example.firebaseapp.com',
    firestoreDatabaseId: 'remixed-firestore-database-id',
  });
  assert.equal(placeholder.valid, false);
  assert.ok(placeholder.error);

  const missing = validateFirebaseClientConfig({ projectId: 'my-proj' });
  assert.equal(missing.valid, false);
  assert.equal(missing.config, null);
});
