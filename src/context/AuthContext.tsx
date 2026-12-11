import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider, isGoogleSignInConfigured } from '../lib/firebase';
import { syncMinimalUserProfile } from '../services/userProfileService';
import type { VerifiedAdminSession } from '../types/firestore';
import {
  canAccessAdminPanel,
  canWriteStorefrontConfig,
  formatFirebaseAuthError,
  resolveRoleFromClaims,
} from '../utils/authz';

export interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  sessionLoading: boolean;
  verifiedSession: VerifiedAdminSession | null;
  serverVerified: boolean;
  serverVerificationError: string | null;
  googleSignInAvailable: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<{ verificationSent: boolean }>;
  resendVerificationEmail: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshAuthorization: () => Promise<void>;
  getFreshIdToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchServerVerifiedSession(idToken: string): Promise<VerifiedAdminSession> {
  const response = await fetch('/api/admin/session', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  const payload = (await response.json().catch(() => ({}))) as {
    authenticated?: boolean;
    session?: VerifiedAdminSession;
    error?: string;
  };

  if (!response.ok || !payload.authenticated || !payload.session) {
    throw new Error(
      payload.error ?? `Server token verification rejected the session (HTTP ${response.status}).`,
    );
  }

  return payload.session;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [verifiedSession, setVerifiedSession] = useState<VerifiedAdminSession | null>(null);
  const [serverVerified, setServerVerified] = useState(false);
  const [serverVerificationError, setServerVerificationError] = useState<string | null>(null);
  const verificationNonceRef = React.useRef(0);

  const verifyUserSession = useCallback(async (firebaseUser: User | null, forceRefresh = false) => {
    const requestNonce = ++verificationNonceRef.current;

    if (!firebaseUser) {
      setVerifiedSession(null);
      setServerVerified(false);
      setServerVerificationError(null);
      setSessionLoading(false);
      return;
    }

    setSessionLoading(true);
    setServerVerificationError(null);

    try {
      const idToken = await firebaseUser.getIdToken(forceRefresh);
      const tokenResult = await firebaseUser.getIdTokenResult(false);

      if (verificationNonceRef.current !== requestNonce) {
        return;
      }

      // Verify token & custom claims against the Express server boundary
      try {
        const session = await fetchServerVerifiedSession(idToken);
        if (verificationNonceRef.current !== requestNonce) {
          return;
        }
        setVerifiedSession(session);
        setServerVerified(true);
      } catch (serverErr) {
        if (verificationNonceRef.current !== requestNonce) {
          return;
        }
        // Never escalate privileges on server verification failure; keep conservative customer fallback
        const claimRole = resolveRoleFromClaims(tokenResult.claims);
        setVerifiedSession({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          emailVerified: firebaseUser.emailVerified,
          displayName: firebaseUser.displayName,
          role: claimRole,
          isAdmin: false,
          canAccessAdmin: false,
          canWriteConfig: false,
          claimsSource: 'firebase-custom-claims',
        });
        setServerVerified(false);
        setServerVerificationError(
          serverErr instanceof Error
            ? serverErr.message
            : 'Unable to verify Firebase ID token on the server.',
        );
      }

      // Sync minimal non-privileged profile document in Firestore (non-blocking)
      if (
        verificationNonceRef.current === requestNonce &&
        firebaseUser.emailVerified &&
        firebaseUser.email
      ) {
        void syncMinimalUserProfile(firebaseUser).catch((profileErr) => {
          console.warn('Minimal user profile sync notice:', profileErr);
        });
      }
    } catch (err) {
      if (verificationNonceRef.current !== requestNonce) {
        return;
      }
      setVerifiedSession(null);
      setServerVerified(false);
      setServerVerificationError(formatFirebaseAuthError(err));
    } finally {
      if (verificationNonceRef.current === requestNonce) {
        setSessionLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      void verifyUserSession(nextUser, false);
    });
    return unsubscribe;
  }, [verifyUserSession]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      await verifyUserSession(credential.user, true);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, [verifyUserSession]);

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      try {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const trimmedName = fullName.trim().slice(0, 120);
        if (trimmedName) {
          await updateProfile(credential.user, { displayName: trimmedName });
        }
        let verificationSent = false;
        try {
          await sendEmailVerification(credential.user);
          verificationSent = true;
        } catch {
          verificationSent = false;
        }
        await verifyUserSession(credential.user, true);
        return { verificationSent };
      } catch (err) {
        throw new Error(formatFirebaseAuthError(err));
      }
    },
    [verifyUserSession],
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('Sign in to request a verification email.');
    }
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isGoogleSignInConfigured) {
      throw new Error('Google Sign-In is not configured for this Firebase project.');
    }
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      await verifyUserSession(credential.user, true);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, [verifyUserSession]);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const signOutUser = useCallback(async () => {
    // Invalidate any in-flight verification requests and remove protected access immediately
    verificationNonceRef.current += 1;
    setUser(null);
    setVerifiedSession(null);
    setServerVerified(false);
    setServerVerificationError(null);
    setSessionLoading(false);
    await signOut(auth);
  }, []);

  const refreshAuthorization = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await verifyUserSession(auth.currentUser, true);
  }, [verifyUserSession]);

  const getFreshIdToken = useCallback(async (forceRefresh = false): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken(forceRefresh);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    // Re-assert invariants defensively on the client representation
    const normalizedSession = verifiedSession
      ? {
          ...verifiedSession,
          canAccessAdmin:
            serverVerified &&
            canAccessAdminPanel(verifiedSession.role, verifiedSession.emailVerified),
          canWriteConfig:
            serverVerified &&
            canWriteStorefrontConfig(verifiedSession.role, verifiedSession.emailVerified),
        }
      : null;

    return {
      user,
      authReady,
      sessionLoading,
      verifiedSession: normalizedSession,
      serverVerified,
      serverVerificationError,
      googleSignInAvailable: isGoogleSignInConfigured,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      signInWithGoogle,
      sendPasswordReset,
      signOutUser,
      refreshAuthorization,
      getFreshIdToken,
    };
  }, [
    user,
    authReady,
    sessionLoading,
    verifiedSession,
    serverVerified,
    serverVerificationError,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    signInWithGoogle,
    sendPasswordReset,
    signOutUser,
    refreshAuthorization,
    getFreshIdToken,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
