import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIRESTORE_COLLECTIONS, userProfileDocSchema } from '../types/firestore';

/**
 * Maintains the minimum private profile document at `users/{uid}`.
 *
 * Security boundary:
 * - Only runs for users with a verified email address.
 * - Never writes or reads any `role` or `isAdmin` field; authorization is strictly
 *   governed by Firebase Custom Claims.
 * - Preserves `uid` and `createdAt` immutably on subsequent logins.
 */
export async function syncMinimalUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email || !user.emailVerified) {
    return;
  }

  const providerIds = user.providerData
    .map((provider) => provider.providerId)
    .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    .slice(0, 6);

  const validated = userProfileDocSchema.safeParse({
    uid: user.uid,
    email: user.email,
    displayName: (user.displayName ?? '').slice(0, 120),
    photoUrl: (user.photoURL ?? '').slice(0, 500),
    providerIds: providerIds.length > 0 ? providerIds : ['password'],
  });

  if (!validated.success) {
    return;
  }

  const userPath = `${FIRESTORE_COLLECTIONS.users}/${user.uid}`;
  const userRef = doc(db, FIRESTORE_COLLECTIONS.users, user.uid);

  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        ...validated.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: validated.data.displayName,
        photoUrl: validated.data.photoUrl,
        providerIds: validated.data.providerIds,
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}
