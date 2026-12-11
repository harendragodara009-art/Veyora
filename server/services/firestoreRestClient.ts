import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface FirestoreRestTarget {
  projectId: string;
  databaseId: string;
  documentsBaseUrl: string;
  documentsResourcePrefix: string;
}

export type FirestoreRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

export interface FirestoreRestDocument {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
  createTime?: string;
  updateTime?: string;
}

export class FirestoreRestError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'FirestoreRestError';
    this.status = status;
    this.code = code;
  }
}

let cachedTarget: FirestoreRestTarget | null = null;

export function resolveFirestoreRestTarget(): FirestoreRestTarget {
  if (cachedTarget) return cachedTarget;

  const configPath = path.resolve(__dirname, '..', '..', 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json not found. Firebase must be provisioned first.');
  }

  const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
    projectId?: string;
    firestoreDatabaseId?: string;
  };

  const projectId = (process.env.FIREBASE_PROJECT_ID?.trim() || parsed.projectId?.trim() || '');
  const databaseId =
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    parsed.firestoreDatabaseId?.trim() ||
    '(default)';

  if (!projectId || projectId === 'remixed-project-id') {
    throw new Error('Valid Firebase projectId is not configured.');
  }

  const documentsResourcePrefix = `projects/${projectId}/databases/${databaseId}/documents`;
  const documentsBaseUrl = `https://firestore.googleapis.com/v1/${documentsResourcePrefix}`;

  cachedTarget = {
    projectId,
    databaseId,
    documentsBaseUrl,
    documentsResourcePrefix,
  };
  return cachedTarget;
}

export function toFirestoreValue(
  value: unknown,
  options?: { asTimestamp?: boolean; asInteger?: boolean },
): FirestoreRestValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (options?.asInteger || Number.isInteger(value)) {
      return { integerValue: String(Math.trunc(value)) };
    }
    return { doubleValue: value };
  }
  if (typeof value === 'string') {
    if (options?.asTimestamp) {
      return { timestampValue: value };
    }
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function fromFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      obj[k] = fromFirestoreValue(v);
    }
    return obj;
  }
  return null;
}

export function decodeFirestoreDocument(doc: FirestoreRestDocument): Record<string, unknown> {
  const parts = doc.name.split('/');
  const id = parts[parts.length - 1] ?? '';
  const result: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    result[k] = fromFirestoreValue(v);
  }
  return result;
}

async function parseFirestoreResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const first = Array.isArray(json) ? json[0] : json;
    const errObj =
      first && typeof first === 'object' && 'error' in first
        ? (first as { error?: { status?: string; message?: string } }).error
        : undefined;
    const code = errObj?.status ?? `HTTP_${res.status}`;
    const message = errObj?.message ?? `Firestore request failed with HTTP ${res.status}.`;
    throw new FirestoreRestError(res.status, code, message);
  }

  return json;
}

export async function firestoreRestRunQuery(params: {
  collectionId: string;
  parentPath?: string;
  whereField?: string;
  whereValue?: unknown;
  limit: number;
  bearerToken?: string;
}): Promise<Record<string, unknown>[]> {
  const target = resolveFirestoreRestTarget();
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: params.collectionId }],
    limit: Math.max(1, Math.min(200, params.limit)),
  };

  if (params.whereField !== undefined) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: params.whereField },
        op: 'EQUAL',
        value: toFirestoreValue(params.whereValue),
      },
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (params.bearerToken) {
    headers.Authorization = `Bearer ${params.bearerToken}`;
  }

  const sanitizedParent = params.parentPath
    ? params.parentPath
        .split('/')
        .filter(Boolean)
        .map((seg) => encodeURIComponent(seg))
        .join('/')
    : '';

  const queryUrl = sanitizedParent
    ? `${target.documentsBaseUrl}/${sanitizedParent}:runQuery`
    : `${target.documentsBaseUrl}:runQuery`;

  const res = await fetch(queryUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
  });

  const rows = (await parseFirestoreResponse(res)) as Array<{
    document?: FirestoreRestDocument;
  }>;

  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row) => Boolean(row.document))
    .map((row) => decodeFirestoreDocument(row.document!));
}

export async function firestoreRestGetDocumentWithMeta(params: {
  collectionId: string;
  docId: string;
  parentPath?: string;
  bearerToken?: string;
}): Promise<{ data: Record<string, unknown>; updateTime?: string } | null> {
  const target = resolveFirestoreRestTarget();
  const headers: Record<string, string> = {};
  if (params.bearerToken) {
    headers.Authorization = `Bearer ${params.bearerToken}`;
  }

  const sanitizedParent = params.parentPath
    ? params.parentPath
        .split('/')
        .filter(Boolean)
        .map((seg) => encodeURIComponent(seg))
        .join('/')
    : '';

  const docUrl = sanitizedParent
    ? `${target.documentsBaseUrl}/${sanitizedParent}/${encodeURIComponent(params.collectionId)}/${encodeURIComponent(params.docId)}`
    : `${target.documentsBaseUrl}/${encodeURIComponent(params.collectionId)}/${encodeURIComponent(params.docId)}`;

  const res = await fetch(docUrl, { method: 'GET', headers });

  if (res.status === 404) {
    return null;
  }

  const doc = (await parseFirestoreResponse(res)) as FirestoreRestDocument;
  return {
    data: decodeFirestoreDocument(doc),
    updateTime: doc.updateTime,
  };
}

export async function firestoreRestGetDocument(params: {
  collectionId: string;
  docId: string;
  parentPath?: string;
  bearerToken?: string;
}): Promise<Record<string, unknown> | null> {
  const result = await firestoreRestGetDocumentWithMeta(params);
  return result ? result.data : null;
}

export interface FirestoreCommitWriteSpec {
  collectionId: string;
  docId: string;
  fields: Record<string, FirestoreRestValue>;
  serverTimestampFields: string[];
  existsPrecondition?: boolean;
  updateTimePrecondition?: string;
}

export async function firestoreRestCommitWrites(params: {
  writes: FirestoreCommitWriteSpec[];
  bearerToken: string;
}): Promise<{ commitTime: string }> {
  const target = resolveFirestoreRestTarget();

  const writes = params.writes.map((spec) => {
    const docName = `${target.documentsResourcePrefix}/${spec.collectionId}/${spec.docId}`;
    const writeObj: Record<string, unknown> = {
      update: {
        name: docName,
        fields: spec.fields,
      },
    };

    if (spec.serverTimestampFields.length > 0) {
      writeObj.updateTransforms = spec.serverTimestampFields.map((fieldPath) => ({
        fieldPath,
        setToServerValue: 'REQUEST_TIME',
      }));
    }

    if (spec.updateTimePrecondition) {
      writeObj.currentDocument = { updateTime: spec.updateTimePrecondition };
    } else if (spec.existsPrecondition !== undefined) {
      writeObj.currentDocument = { exists: spec.existsPrecondition };
    }

    return writeObj;
  });

  const res = await fetch(`${target.documentsBaseUrl}:commit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.bearerToken}`,
    },
    body: JSON.stringify({ writes }),
  });

  const data = (await parseFirestoreResponse(res)) as { commitTime?: string };
  return {
    commitTime: data.commitTime ?? new Date().toISOString(),
  };
}
