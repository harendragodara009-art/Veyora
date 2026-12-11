import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { trackStorefrontEvent } from '../lib/analytics';
import type { PublicProduct } from '../schemas/catalogue.schema';
import {
  calculateCartSubtotalPaiseSafe,
  MAX_CART_ITEM_QTY,
  type CartItemDoc,
  type WishlistItemDoc,
} from '../schemas/commerce.schema';
import { fetchPublicProducts } from '../services/catalogueApi';
import { fetchPublicAvailabilityMap } from '../services/inventoryApi';
import type { CustomerAvailabilityView } from '../schemas/inventory.schema';
import {
  addWishlistItemDoc,
  clearAllCartItemDocs,
  listCartItemDocs,
  listWishlistItemDocs,
  removeCartItemDoc,
  removeWishlistItemDoc,
  upsertCartItemDoc,
} from '../services/customerFirestoreService';
import { useAuth } from './AuthContext';

export interface HydratedCartItem {
  productId: string;
  qty: number;
  addedAt: string;
  updatedAt: string;
  product: PublicProduct | null;
  available: boolean;
  unavailableReason: string | null;
  lineSubtotal: number | null;
}

export interface HydratedWishlistItem {
  productId: string;
  addedAt: string;
  product: PublicProduct | null;
  available: boolean;
  unavailableReason: string | null;
}

export interface CommerceActionResult {
  ok: boolean;
  requiresAuth?: boolean;
  message?: string;
}

export interface CustomerCommerceContextValue {
  cartItems: HydratedCartItem[];
  wishlistItems: HydratedWishlistItem[];
  cartCount: number;
  wishlistCount: number;
  estimatedSubtotal: number;
  hasUnavailableCartItems: boolean;
  loading: boolean;
  mutatingProductId: string | null;
  error: string | null;
  authPromptMessage: string | null;
  dismissAuthPrompt: () => void;
  refreshCommerce: () => Promise<void>;
  addToCart: (productId: string, deltaQty?: number) => Promise<CommerceActionResult>;
  updateCartQty: (productId: string, nextQty: number) => Promise<CommerceActionResult>;
  removeFromCart: (productId: string) => Promise<CommerceActionResult>;
  clearCart: () => Promise<CommerceActionResult>;
  toggleWishlist: (productId: string) => Promise<CommerceActionResult>;
  isInWishlist: (productId: string) => boolean;
  getProductAvailability: (productId: string) => CustomerAvailabilityView | null;
}

const CustomerCommerceContext = createContext<CustomerCommerceContextValue | null>(null);

export function CustomerCommerceProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const [rawCart, setRawCart] = useState<CartItemDoc[]>([]);
  const [rawWishlist, setRawWishlist] = useState<WishlistItemDoc[]>([]);
  const [catalogueMap, setCatalogueMap] = useState<Record<string, PublicProduct>>({});
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, CustomerAvailabilityView>>({});
  const [loading, setLoading] = useState(false);
  const [mutatingProductId, setMutatingProductId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(null);

  const loadPublicAvailability = useCallback(async () => {
    try {
      const map = await fetchPublicAvailabilityMap();
      setAvailabilityMap(map);
    } catch {
      // Fail safely without breaking storefront browsing; missing entries render honest confirming state
    }
  }, []);

  useEffect(() => {
    void loadPublicAvailability();
  }, [loadPublicAvailability]);

  const loadCommerceState = useCallback(async () => {
    if (!authReady) return;
    if (!user) {
      setRawCart([]);
      setRawWishlist([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [cartDocs, wishlistDocs, catalogueRes, publicAvail] = await Promise.all([
        listCartItemDocs(),
        listWishlistItemDocs(),
        fetchPublicProducts({ page: 1, pageSize: 48 }),
        fetchPublicAvailabilityMap().catch(() => ({} as Record<string, CustomerAvailabilityView>)),
      ]);
      const byId: Record<string, PublicProduct> = {};
      for (const prod of catalogueRes.products) {
        byId[prod.id] = prod;
      }
      setCatalogueMap(byId);
      setAvailabilityMap(publicAvail);
      setRawCart(cartDocs);
      setRawWishlist(wishlistDocs);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your shopping bag and wishlist right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadCommerceState();
  }, [loadCommerceState]);

  const cartItems = useMemo<HydratedCartItem[]>(() => {
    return rawCart.map((docItem) => {
      const product = catalogueMap[docItem.productId] ?? null;
      if (!product) {
        return {
          ...docItem,
          product: null,
          available: false,
          unavailableReason: 'This piece is no longer published or its department is inactive.',
          lineSubtotal: null,
        };
      }
      const lineSubtotal = calculateCartSubtotalPaiseSafe([
        { unitPrice: product.sellingPrice, qty: docItem.qty },
      ]);
      const invAvail = availabilityMap[docItem.productId];
      if (invAvail) {
        if (invAvail.state === 'unavailable') {
          return {
            ...docItem,
            product,
            available: false,
            unavailableReason: 'Currently unavailable.',
            lineSubtotal,
          };
        }
        if (invAvail.state === 'confirming') {
          return {
            ...docItem,
            product,
            available: false,
            unavailableReason: 'Availability being confirmed.',
            lineSubtotal,
          };
        }
        if (invAvail.state === 'tracking_disabled') {
          return {
            ...docItem,
            product,
            available: false,
            unavailableReason:
              product.availability === 'out_of_stock'
                ? 'Currently unavailable.'
                : 'Availability being confirmed pending store inventory policy.',
            lineSubtotal,
          };
        }
      } else if (product.availability === 'out_of_stock') {
        return {
          ...docItem,
          product,
          available: false,
          unavailableReason: 'Currently unavailable.',
          lineSubtotal,
        };
      }
      return {
        ...docItem,
        product,
        available: true,
        unavailableReason: null,
        lineSubtotal,
      };
    });
  }, [rawCart, catalogueMap, availabilityMap]);

  const wishlistItems = useMemo<HydratedWishlistItem[]>(() => {
    return rawWishlist.map((docItem) => {
      const product = catalogueMap[docItem.productId] ?? null;
      if (!product) {
        return {
          ...docItem,
          product: null,
          available: false,
          unavailableReason: 'This saved piece is currently unavailable or unpublished.',
        };
      }
      const invAvail = availabilityMap[docItem.productId];
      if (invAvail?.state === 'unavailable' || product.availability === 'out_of_stock') {
        return {
          ...docItem,
          product,
          available: false,
          unavailableReason: 'Currently unavailable.',
        };
      }
      if (invAvail?.state === 'confirming' || invAvail?.state === 'tracking_disabled') {
        return {
          ...docItem,
          product,
          available: false,
          unavailableReason: 'Availability being confirmed.',
        };
      }
      return {
        ...docItem,
        product,
        available: true,
        unavailableReason: null,
      };
    });
  }, [rawWishlist, catalogueMap, availabilityMap]);

  const cartCount = useMemo(
    () => rawCart.reduce((sum, item) => sum + item.qty, 0),
    [rawCart],
  );

  const wishlistCount = rawWishlist.length;

  const estimatedSubtotal = useMemo(() => {
    const availableLines = cartItems
      .filter((item) => item.available && item.product)
      .map((item) => ({ unitPrice: item.product!.sellingPrice, qty: item.qty }));
    return calculateCartSubtotalPaiseSafe(availableLines);
  }, [cartItems]);

  const hasUnavailableCartItems = useMemo(
    () => cartItems.some((item) => !item.available),
    [cartItems],
  );

  const wishlistIdSet = useMemo(
    () => new Set(rawWishlist.map((w) => w.productId)),
    [rawWishlist],
  );

  const addToCart = useCallback(
    async (productId: string, deltaQty = 1): Promise<CommerceActionResult> => {
      if (!user) {
        setAuthPromptMessage('Sign in to save items to your persistent VEYORA shopping bag.');
        return { ok: false, requiresAuth: true };
      }
      const existing = rawCart.find((item) => item.productId === productId);
      const nextQty = (existing?.qty ?? 0) + Math.trunc(deltaQty);
      if (nextQty < 1 || nextQty > MAX_CART_ITEM_QTY) {
        return {
          ok: false,
          message: `You can keep between 1 and ${MAX_CART_ITEM_QTY} units of this piece in your bag.`,
        };
      }

      setMutatingProductId(productId);
      setError(null);
      try {
        await upsertCartItemDoc(productId, nextQty);
        await loadCommerceState();
        const prod = catalogueMap[productId];
        trackStorefrontEvent('add_to_cart', {
          productId,
          sku: prod?.sku,
          currency: 'INR',
          value: prod?.sellingPrice,
          quantity: deltaQty,
        });
        return { ok: true, message: 'Added to your shopping bag.' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to update shopping bag.';
        setError(msg);
        return { ok: false, message: msg };
      } finally {
        setMutatingProductId(null);
      }
    },
    [user, rawCart, loadCommerceState, catalogueMap],
  );

  const updateCartQty = useCallback(
    async (productId: string, nextQty: number): Promise<CommerceActionResult> => {
      if (!user) {
        setAuthPromptMessage('Sign in to manage your VEYORA shopping bag.');
        return { ok: false, requiresAuth: true };
      }
      if (!Number.isInteger(nextQty) || nextQty < 1 || nextQty > MAX_CART_ITEM_QTY) {
        return {
          ok: false,
          message: `Quantity must be a whole number between 1 and ${MAX_CART_ITEM_QTY}.`,
        };
      }

      setMutatingProductId(productId);
      setError(null);
      try {
        await upsertCartItemDoc(productId, nextQty);
        await loadCommerceState();
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to update quantity.';
        setError(msg);
        return { ok: false, message: msg };
      } finally {
        setMutatingProductId(null);
      }
    },
    [user, loadCommerceState],
  );

  const removeFromCart = useCallback(
    async (productId: string): Promise<CommerceActionResult> => {
      if (!user) {
        return { ok: false, requiresAuth: true };
      }
      setMutatingProductId(productId);
      setError(null);
      try {
        await removeCartItemDoc(productId);
        await loadCommerceState();
        trackStorefrontEvent('remove_from_cart', { productId });
        return { ok: true, message: 'Removed from your shopping bag.' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to remove item.';
        setError(msg);
        return { ok: false, message: msg };
      } finally {
        setMutatingProductId(null);
      }
    },
    [user, loadCommerceState],
  );

  const clearCart = useCallback(async (): Promise<CommerceActionResult> => {
    if (!user) {
      return { ok: false, requiresAuth: true };
    }
    setLoading(true);
    setError(null);
    try {
      await clearAllCartItemDocs();
      setRawCart([]);
      return { ok: true, message: 'Shopping bag cleared.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to clear shopping bag.';
      setError(msg);
      return { ok: false, message: msg };
    } finally {
      setLoading(false);
    }
  }, [user]);

  const toggleWishlist = useCallback(
    async (productId: string): Promise<CommerceActionResult> => {
      if (!user) {
        setAuthPromptMessage('Sign in to save favourite pieces to your VEYORA wishlist.');
        return { ok: false, requiresAuth: true };
      }
      setMutatingProductId(productId);
      setError(null);
      try {
        const alreadySaved = wishlistIdSet.has(productId);
        if (alreadySaved) {
          await removeWishlistItemDoc(productId);
        } else {
          await addWishlistItemDoc(productId);
          trackStorefrontEvent('add_to_wishlist', { productId });
        }
        await loadCommerceState();
        return {
          ok: true,
          message: alreadySaved ? 'Removed from wishlist.' : 'Saved to wishlist.',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to update wishlist.';
        setError(msg);
        return { ok: false, message: msg };
      } finally {
        setMutatingProductId(null);
      }
    },
    [user, wishlistIdSet, loadCommerceState],
  );

  const isInWishlist = useCallback(
    (productId: string) => wishlistIdSet.has(productId),
    [wishlistIdSet],
  );

  const getProductAvailability = useCallback(
    (productId: string): CustomerAvailabilityView | null => availabilityMap[productId] ?? null,
    [availabilityMap],
  );

  const dismissAuthPrompt = useCallback(() => setAuthPromptMessage(null), []);

  const value = useMemo<CustomerCommerceContextValue>(
    () => ({
      cartItems,
      wishlistItems,
      cartCount,
      wishlistCount,
      estimatedSubtotal,
      hasUnavailableCartItems,
      loading,
      mutatingProductId,
      error,
      authPromptMessage,
      dismissAuthPrompt,
      refreshCommerce: loadCommerceState,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
      getProductAvailability,
    }),
    [
      cartItems,
      wishlistItems,
      cartCount,
      wishlistCount,
      estimatedSubtotal,
      hasUnavailableCartItems,
      loading,
      mutatingProductId,
      error,
      authPromptMessage,
      dismissAuthPrompt,
      loadCommerceState,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
      getProductAvailability,
    ],
  );

  return (
    <CustomerCommerceContext.Provider value={value}>
      {children}
    </CustomerCommerceContext.Provider>
  );
}

export function useCustomerCommerce(): CustomerCommerceContextValue {
  const ctx = useContext(CustomerCommerceContext);
  if (!ctx) {
    throw new Error('useCustomerCommerce must be used inside CustomerCommerceProvider');
  }
  return ctx;
}
