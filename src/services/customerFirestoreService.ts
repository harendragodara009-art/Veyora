import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { documentIdSchema } from '../schemas/catalogue.schema';
import {
  addressInputSchema,
  addressRecordSchema,
  cartQuantitySchema,
  MAX_CART_DISTINCT_ITEMS,
  type AddressInput,
  type AddressRecord,
  type CartItemDoc,
  type WishlistItemDoc,
} from '../schemas/commerce.schema';

function requireAuthenticatedUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in to access your saved account data.');
  }
  return uid;
}

function toIsoTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function generateAddressId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `addr_${rand}`;
}

// =============================================================================
// Customer Address Book (`users/{uid}/addresses/{addressId}`)
// =============================================================================

export async function listCustomerAddresses(): Promise<AddressRecord[]> {
  const uid = requireAuthenticatedUid();
  const path = `users/${uid}/addresses`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'addresses'), limit(30)));
    const results: AddressRecord[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      const parsed = addressRecordSchema.safeParse({
        id: d.id,
        label: data.label,
        recipientName: data.recipientName,
        phone: data.phone,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2 ?? '',
        landmark: data.landmark ?? '',
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        countryCode: data.countryCode ?? 'IN',
        isDefault: Boolean(data.isDefault),
        createdAt: toIsoTimestamp(data.createdAt),
        updatedAt: toIsoTimestamp(data.updatedAt),
      });
      if (parsed.success) {
        results.push(parsed.data);
      }
    }
    return results.sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCustomerAddress(
  rawInput: AddressInput,
  existingAddressId?: string,
): Promise<AddressRecord[]> {
  const uid = requireAuthenticatedUid();
  const parsed = addressInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid address fields.');
  }

  const targetId = existingAddressId
    ? documentIdSchema.parse(existingAddressId)
    : generateAddressId();
  const path = `users/${uid}/addresses/${targetId}`;

  try {
    const existingList = await listCustomerAddresses();
    const shouldBeDefault =
      parsed.data.isDefault || existingList.length === 0 || (existingList.length === 1 && existingList[0]?.id === targetId);

    const batch = writeBatch(db);
    const targetRef = doc(db, 'users', uid, 'addresses', targetId);

    if (shouldBeDefault) {
      for (const addr of existingList) {
        if (addr.id !== targetId && addr.isDefault) {
          batch.update(doc(db, 'users', uid, 'addresses', addr.id), {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    if (existingAddressId) {
      batch.update(targetRef, {
        label: parsed.data.label,
        recipientName: parsed.data.recipientName,
        phone: parsed.data.phone,
        addressLine1: parsed.data.addressLine1,
        addressLine2: parsed.data.addressLine2,
        landmark: parsed.data.landmark,
        city: parsed.data.city,
        state: parsed.data.state,
        pincode: parsed.data.pincode,
        countryCode: 'IN',
        isDefault: shouldBeDefault,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(targetRef, {
        label: parsed.data.label,
        recipientName: parsed.data.recipientName,
        phone: parsed.data.phone,
        addressLine1: parsed.data.addressLine1,
        addressLine2: parsed.data.addressLine2,
        landmark: parsed.data.landmark,
        city: parsed.data.city,
        state: parsed.data.state,
        pincode: parsed.data.pincode,
        countryCode: 'IN',
        isDefault: shouldBeDefault,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return listCustomerAddresses();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function setDefaultCustomerAddress(addressId: string): Promise<AddressRecord[]> {
  const uid = requireAuthenticatedUid();
  const validId = documentIdSchema.parse(addressId);
  const path = `users/${uid}/addresses/${validId}`;
  try {
    const existingList = await listCustomerAddresses();
    const batch = writeBatch(db);
    for (const addr of existingList) {
      const nextDefault = addr.id === validId;
      if (addr.isDefault !== nextDefault) {
        batch.update(doc(db, 'users', uid, 'addresses', addr.id), {
          isDefault: nextDefault,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    return listCustomerAddresses();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCustomerAddress(addressId: string): Promise<AddressRecord[]> {
  const uid = requireAuthenticatedUid();
  const validId = documentIdSchema.parse(addressId);
  const path = `users/${uid}/addresses/${validId}`;
  try {
    const existingList = await listCustomerAddresses();
    const target = existingList.find((a) => a.id === validId);
    const remaining = existingList.filter((a) => a.id !== validId);

    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'addresses', validId));
    if (target?.isDefault && remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
      batch.update(doc(db, 'users', uid, 'addresses', remaining[0].id), {
        isDefault: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return listCustomerAddresses();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// =============================================================================
// Persistent Cart (`carts/{uid}/items/{productId}`)
// Strictly writes ONLY `{ qty, addedAt, updatedAt }` — zero client prices!
// =============================================================================

export async function listCartItemDocs(): Promise<CartItemDoc[]> {
  const uid = requireAuthenticatedUid();
  const path = `carts/${uid}/items`;
  try {
    const snap = await getDocs(
      query(collection(db, 'carts', uid, 'items'), limit(MAX_CART_DISTINCT_ITEMS)),
    );
    const items: CartItemDoc[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      const qtyParsed = cartQuantitySchema.safeParse(data.qty);
      if (!qtyParsed.success) continue;
      items.push({
        productId: d.id,
        qty: qtyParsed.data,
        addedAt: toIsoTimestamp(data.addedAt),
        updatedAt: toIsoTimestamp(data.updatedAt),
      });
    }
    return items.sort((a, b) => Date.parse(a.addedAt) - Date.parse(b.addedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertCartItemDoc(productId: string, qty: number): Promise<void> {
  const uid = requireAuthenticatedUid();
  const validProductId = documentIdSchema.parse(productId);
  const validQty = cartQuantitySchema.parse(qty);
  const path = `carts/${uid}/items/${validProductId}`;
  const ref = doc(db, 'carts', uid, 'items', validProductId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        qty: validQty,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        qty: validQty,
        addedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeCartItemDoc(productId: string): Promise<void> {
  const uid = requireAuthenticatedUid();
  const validProductId = documentIdSchema.parse(productId);
  const path = `carts/${uid}/items/${validProductId}`;
  try {
    await deleteDoc(doc(db, 'carts', uid, 'items', validProductId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllCartItemDocs(): Promise<void> {
  const uid = requireAuthenticatedUid();
  const path = `carts/${uid}/items`;
  try {
    const snap = await getDocs(
      query(collection(db, 'carts', uid, 'items'), limit(MAX_CART_DISTINCT_ITEMS)),
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// =============================================================================
// Persistent Wishlist (`wishlists/{uid}/items/{productId}`)
// Strictly writes ONLY `{ addedAt }` — zero client prices or product titles!
// =============================================================================

export async function listWishlistItemDocs(): Promise<WishlistItemDoc[]> {
  const uid = requireAuthenticatedUid();
  const path = `wishlists/${uid}/items`;
  try {
    const snap = await getDocs(query(collection(db, 'wishlists', uid, 'items'), limit(100)));
    return snap.docs
      .map((d) => ({
        productId: d.id,
        addedAt: toIsoTimestamp(d.data().addedAt),
      }))
      .sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addWishlistItemDoc(productId: string): Promise<void> {
  const uid = requireAuthenticatedUid();
  const validProductId = documentIdSchema.parse(productId);
  const path = `wishlists/${uid}/items/${validProductId}`;
  try {
    await setDoc(doc(db, 'wishlists', uid, 'items', validProductId), {
      addedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeWishlistItemDoc(productId: string): Promise<void> {
  const uid = requireAuthenticatedUid();
  const validProductId = documentIdSchema.parse(productId);
  const path = `wishlists/${uid}/items/${validProductId}`;
  try {
    await deleteDoc(doc(db, 'wishlists', uid, 'items', validProductId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
