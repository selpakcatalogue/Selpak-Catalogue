"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useHydrated } from "@/lib/use-hydrated";

/** productId → quantity */
type Lines = Record<number, number>;

interface ShopContextValue {
  /** False until the saved cart and the session have been read. */
  ready: boolean;
  userId: string | null;
  email: string | null;
  lines: Lines;
  count: number;
  add: (productId: number, quantity?: number) => Promise<boolean>;
  setQuantity: (productId: number, quantity: number) => Promise<boolean>;
  remove: (productId: number) => Promise<boolean>;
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

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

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
    const { data: validProducts, error: lookupError } = await supabase
      .from("products")
      .select("id")
      .in(
        "id",
        toSave.map((row) => row.product_id),
      )
      .eq("is_active", true)
      .is("deleted_at", null);
    if (lookupError) return merged;

    const validIds = new Set((validProducts ?? []).map((p) => p.id));
    const validToSave = toSave.filter((row) => validIds.has(row.product_id));
    if (validToSave.length > 0) {
      const { error } = await supabase
        .from("cart_items")
        .upsert(validToSave.map((row) => ({ ...row, user_id: uid })), { onConflict: "user_id,product_id" });
      if (error) return merged;
      for (const row of validToSave) merged[row.product_id] = row.quantity;
    }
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
  // What the wishlist toggle needs, kept outside React state so a click never works from an old copy:
  // "loaded" settles once the session and the saved lists have been read; "wishlist" is always the latest list.
  // "lines" is the latest cart, so a change never works from an old copy.
  const accountRef = useRef<{ loaded: Deferred<{ userId: string | null }>; wishlist: number[]; lines: Lines } | null>(null);
  // Created on first use. Only read inside callbacks and effects, never while rendering.
  const getAccount = useCallback(() => (accountRef.current ??= { loaded: deferred<{ userId: string | null }>(), wishlist: [], lines: {} }), []);
  const commitLines = useCallback(
    (next: Lines) => {
      getAccount().lines = next;
      setLines(next);
    },
    [getAccount],
  );

  const loadAccount = useCallback(
    async (uid: string) => {
      // Bring over anything added before signing in, then read the wishlist.
      const [merged, { data: wishRows }] = await Promise.all([
        mergeLocalCartToAccount(supabase, uid),
        supabase.from("wishlist_items").select("product_id"),
      ]);
      commitLines(merged);
      const account = getAccount();
      account.wishlist = (wishRows ?? []).map((row) => row.product_id);
      setWishlist(account.wishlist);
    },
    [supabase, getAccount, commitLines],
  );

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      if (userRef.current === uid) return; // token refresh: nothing changed
      userRef.current = uid;
      // Supabase asks us not to call it from inside this callback, so defer.
      setTimeout(async () => {
        const account = getAccount();
        setUserId(uid);
        setEmail(session?.user?.email ?? null);
        if (uid) {
          await loadAccount(uid);
        } else {
          commitLines(readLocal());
          account.wishlist = [];
          setWishlist([]);
        }
        setReady(true);
        // Answer anyone waiting, and keep the answer current after a later sign-in or sign-out.
        account.loaded.resolve({ userId: uid });
        account.loaded = deferred<{ userId: string | null }>();
        account.loaded.resolve({ userId: uid });
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [supabase, loadAccount, getAccount, commitLines]);

  /**
   * Changes one cart line. `quantity` may be a number or a function of the current quantity.
   * Waits until the saved cart has loaded, so a tap made while the page is still opening is
   * never overwritten by the cart arriving a moment later.
   */
  const save = useCallback(
    async (productId: number, quantity: number | ((current: number) => number)) => {
      const account = getAccount();
      const { userId: uid } = await account.loaded.promise;
      const previous = account.lines;
      const wanted = typeof quantity === "function" ? quantity(previous[productId] ?? 0) : quantity;
      const next = { ...previous };
      if (wanted <= 0) delete next[productId];
      else next[productId] = Math.min(wanted, MAX_QUANTITY);
      commitLines(next);

      if (!uid) {
        writeLocal(next);
        return true;
      }
      const userId = uid;
      let savedOk = true;
      const write = (async () => {
        const { error } =
          wanted <= 0
            ? await supabase.from("cart_items").delete().eq("user_id", userId).eq("product_id", productId)
            : await supabase
                .from("cart_items")
                .upsert({ user_id: userId, product_id: productId, quantity: next[productId] }, { onConflict: "user_id,product_id" });
        if (error) {
          savedOk = false;
          commitLines(previous);
          toast.error("Could not update your cart. Check your connection and try again.");
        }
      })();
      // Remember unfinished saves so checkout can wait for them (see whenSaved).
      pendingRef.current = pendingRef.current.then(() => write);
      await write;
      return savedOk;
    },
    [supabase, getAccount, commitLines],
  );

  /** Resolves once every cart change has reached the account. Checkout reads the cart on the server. */
  const whenSaved = useCallback(() => pendingRef.current, []);

  const add = useCallback((productId: number, quantity = 1) => save(productId, (current) => current + quantity), [save]);
  const remove = useCallback((productId: number) => save(productId, 0), [save]);

  const clearLocal = useCallback(() => {
    writeLocal({});
    commitLines({});
  }, [commitLines]);

  /** Reads the account's cart again, e.g. after the server emptied it when an order was placed. */
  const reloadCart = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase.from("cart_items").select("product_id, quantity");
    const next: Lines = {};
    for (const row of data ?? []) next[row.product_id] = row.quantity;
    commitLines(next);
  }, [supabase, userId, commitLines]);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      // A click can arrive before the session and the saved wishlist have loaded. Wait for that first,
      // otherwise the late-arriving list would overwrite this change.
      const account = getAccount();
      const { userId: uid } = await account.loaded.promise;
      if (!uid) return "login" as const;
      const has = account.wishlist.includes(productId);
      // Save first, show it after. The heart only turns on once the account really has the product,
      // so leaving the page straight after a tap cannot lose it.
      const { error } = has
        ? await supabase.from("wishlist_items").delete().eq("user_id", uid).eq("product_id", productId)
        : await supabase.from("wishlist_items").insert({ user_id: uid, product_id: productId });
      // 23505 = already saved (for example from another tab). That is the result the customer wanted.
      if (error && !(error.code === "23505" && !has)) {
        toast.error("Could not update your wishlist. Try again.");
        return "error" as const;
      }
      account.wishlist = has ? account.wishlist.filter((id) => id !== productId) : [...account.wishlist.filter((id) => id !== productId), productId];
      setWishlist(account.wishlist);
      return has ? ("removed" as const) : ("added" as const);
    },
    [supabase, getAccount],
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

const NO_LINES: Lines = {};
const NO_WISHLIST: number[] = [];

/**
 * Cart, wishlist and session for any component.
 * While React is still attaching to the server's HTML it reports an empty, signed-out state,
 * exactly what the server rendered. Parts of a page are attached at different moments, and
 * without this a late part would see the loaded cart and no longer match its HTML.
 */
export function useShop(): ShopContextValue {
  const value = useContext(ShopContext);
  const hydrated = useHydrated();
  if (!value) throw new Error("useShop must be used inside <ShopProvider>");
  if (hydrated) return value;
  return { ...value, ready: false, userId: null, email: null, lines: NO_LINES, count: 0, wishlist: NO_WISHLIST };
}
