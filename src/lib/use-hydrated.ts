import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False while React is attaching to the HTML the server sent, true afterwards.
 * Anything that depends on the browser (who is signed in, what is in the cart) must wait for this,
 * so the first client render is identical to the server's HTML. This matters most for parts of the
 * page that React hydrates late, after the cart and session have already loaded.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
