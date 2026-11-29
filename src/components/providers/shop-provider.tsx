"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

/** productId → quantity */
type Lines = Record<number, number>;

interface ShopContextValue {
  /** False until the saved cart and the session have been read. */
  ready: boolean;
  userId: string | null;
  email: string | null;
  lines: Lines;
  count: number;
  add: (productId: number, quantity?: number) => Promise<void>;
  setQuantity: (productId: number, quantity: number) => Promise<void>;
  remove: (productId: number) => Promise<void>;
  clearLocal: () => void;
  reloadCart: () => Promise<void>;
  whenSaved: () => Promise<void>;
  wishlist: number[];
  /** Returns "login" when the visitor has to sign in first, "error" when saving failed (a message is already shown). */
  toggleWishlist: (productId: number) => Promise<"added" | "removed" | "login" | "error">;
  signOut: () => Promise<void>;
}

const STORAGE_KEY = "hs.cart.v1";
export const MAX_QUANTITY = 50;
const ShopContext = createContext<ShopContextValue | null>(null);

function readLocal(): Lines {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const lines: Lines = {};
    for (const [id, qty] of Object.entries(parsed as Record<string, unknown>)) {
      const productId = Number(id);
      const quantity = Number(qty);
      if (Number.isInteger(productId) && Number.isInteger(quantity) && quantity > 0) {
        lines[productId] = Math.min(quantity, MAX_QUANTITY);
      }
    }
    return lines;
  } catch {
    return {};
  }
}

function writeLocal(lines: Lines) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Private mode or storage full: the cart still works for this visit.
  }
}

/**
 * Moves the cart saved in this browser into the signed-in account and returns the account's cart.
 * Safe to call more than once: quantities are merged, never added twice.
 */
export async function mergeLocalCartToAccount(supabase: ReturnType<typeof createClient>, uid: string): Promise<Lines> {
  const local = readLocal();
  const { data: cartRows } = await supabase.from("cart_items").select("product_id, quantity");
  const merged: Lines = {};
  for (const row of cartRows ?? []) merged[row.product_id] = row.quantity;

  const toSave = Object.entries(local)
    .map(([id, qty]) => ({ product_id: Number(id), quantity: Math.min(MAX_QUANTITY, Math.max(merged[Number(id)] ?? 0, qty)) }))
    .filter((row) => merged[row.product_id] !== row.quantity);
  if (toSave.length > 0) {
    const { error } = await supabase
      .from("cart_items")
      .upsert(toSave.map((row) => ({ ...row, user_id: uid })), { onConflict: "user_id,product_id" });
    if (!error) for (const row of toSave) merged[row.product_id] = row.quantity;
  }
  writeLocal({});
  return merged;
}

/**
 * Cart, wishlist and sign-in state for the storefront.
 * Signed out: the cart lives in this browser. Signed in: it lives in the account
 * (cart_items table) so it follows the customer to any device.
 */
export function ShopProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [lines, setLines] = useState<Lines>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const userRef = useRef<string | null | undefined>(undefined);
  const pendingRef = useRef<Promise<void>>(Promise.resolve());

  const loadAccount = useCallback(
    async (uid: string) => {
      // Bring over anything added before signing in, then read the wishlist.
      const [merged, { data: wishRows }] = await Promise.all([
        mergeLocalCartToAccount(supabase, uid),
        supabase.from("wishlist_items").select("product_id"),
      ]);
      setLines(merged);
      setWishlist((wishRows ?? []).map((row) => row.product_id));
    },
    [supabase],
  );

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      if (userRef.current === uid) return; // token refresh: nothing changed
      userRef.current = uid;
      // Supabase asks us not to call it from inside this callback, so defer.
      setTimeout(async () => {
        setUserId(uid);
        setEmail(session?.user?.email ?? null);
        if (uid) {
          await loadAccount(uid);
        } else {
          setLines(readLocal());
          setWishlist([]);
        }
        setReady(true);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [supabase, loadAccount]);

  const save = useCallback(
    async (productId: number, quantity: number) => {
      const previous = lines;
      const next = { ...lines };
      if (quantity <= 0) delete next[productId];
      else next[productId] = Math.min(quantity, MAX_QUANTITY);
      setLines(next);

      if (!userId) {
        writeLocal(next);
        return;
      }
      const write = (async () => {
        const { error } =
          quantity <= 0
            ? await supabase.from("cart_items").delete().eq("user_id", userId).eq("product_id", productId)
            : await supabase
                .from("cart_items")
                .upsert({ user_id: userId, product_id: productId, quantity: next[productId] }, { onConflict: "user_id,product_id" });
        if (error) {
          setLines(previous);
          toast.error("Could not update your cart. Check your connection and try again.");
        }
      })();
      // Remember unfinished saves so checkout can wait for them (see whenSaved).
      pendingRef.current = pendingRef.current.then(() => write);
      await write;
    },
    [lines, supabase, userId],
  );

  /** Resolves once every cart change has reached the account. Checkout reads the cart on the server. */
  const whenSaved = useCallback(() => pendingRef.current, []);

  const add = useCallback(
    (productId: number, quantity = 1) => save(productId, (lines[productId] ?? 0) + quantity),
    [lines, save],
  );
  const remove = useCallback((productId: number) => save(productId, 0), [save]);

  const clearLocal = useCallback(() => {
    writeLocal({});
    setLines({});
  }, []);

  /** Reads the account's cart again, e.g. after the server emptied it when an order was placed. */
  const reloadCart = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase.from("cart_items").select("product_id, quantity");
    const next: Lines = {};
    for (const row of data ?? []) next[row.product_id] = row.quantity;
    setLines(next);
  }, [supabase, userId]);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      // A click can arrive before the saved session has been read; ask Supabase directly in that case.
      const uid = userId ?? (await supabase.auth.getSession()).data.session?.user.id ?? null;
      if (!uid) return "login" as const;
      const has = wishlist.includes(productId);
      setWishlist(has ? wishlist.filter((id) => id !== productId) : [...wishlist, productId]);
      const { error } = has
        ? await supabase.from("wishlist_items").delete().eq("user_id", uid).eq("product_id", productId)
        : await supabase.from("wishlist_items").upsert({ user_id: uid, product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true });
      if (error) {
        setWishlist(wishlist);
        toast.error("Could not update your wishlist. Try again.");
        return "error" as const;
      }
      return has ? ("removed" as const) : ("added" as const);
    },
    [supabase, userId, wishlist],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    writeLocal({});
  }, [supabase]);

  const value = useMemo<ShopContextValue>(
    () => ({
      ready,
      userId,
      email,
      lines,
      count: Object.values(lines).reduce((sum, qty) => sum + qty, 0),
      add,
      setQuantity: save,
      remove,
      clearLocal,
      reloadCart,
      whenSaved,
      wishlist,
      toggleWishlist,
      signOut,
    }),
    [ready, userId, email, lines, add, save, remove, clearLocal, reloadCart, whenSaved, wishlist, toggleWishlist, signOut],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopContextValue {
  const value = useContext(ShopContext);
  if (!value) throw new Error("useShop must be used inside <ShopProvider>");
  return value;
}
