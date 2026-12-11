import { z } from 'zod';

export const firebaseClientConfigSchema = z.object({
  projectId: z
    .string()
    .min(1, 'Firebase projectId is required')
    .refine((v) => v !== 'remixed-project-id', 'Placeholder Firebase projectId detected'),
  appId: z.string().min(1, 'Firebase appId is required'),
  apiKey: z.string().min(1, 'Firebase apiKey is required'),
  authDomain: z.string().min(1, 'Firebase authDomain is required'),
  firestoreDatabaseId: z
    .string()
    .min(1, 'Firebase firestoreDatabaseId is required')
    .refine(
      (v) => v !== 'remixed-firestore-database-id',
      'Placeholder Firestore database ID detected',
    ),
  storageBucket: z.string().optional().default(''),
  messagingSenderId: z.string().optional().default(''),
  measurementId: z.string().optional().default(''),
  oAuthClientId: z.string().optional().default(''),
  recaptchaSiteKey: z.string().optional().default(''),
});

export type ValidatedFirebaseClientConfig = z.infer<typeof firebaseClientConfigSchema>;

export interface FirebaseConfigValidationResult {
  valid: boolean;
  config: ValidatedFirebaseClientConfig | null;
  googleSignInConfigured: boolean;
  error: string | null;
}

export function validateFirebaseClientConfig(raw: unknown): FirebaseConfigValidationResult {
  const parsed = firebaseClientConfigSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      config: null,
      googleSignInConfigured: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid Firebase client configuration.',
    };
  }

  return {
    valid: true,
    config: parsed.data,
    googleSignInConfigured: parsed.data.oAuthClientId.trim().length > 0,
    error: null,
  };
}
