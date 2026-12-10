const CART_CHANGED = "lie:cart-changed";
const OPEN_BASKET = "lie:open-basket";

export function notifyCartChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_CHANGED));
  }
}

export function onCartChanged(listener: () => void) {
  window.addEventListener(CART_CHANGED, listener);
  return () => window.removeEventListener(CART_CHANGED, listener);
}

export function openBasket() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OPEN_BASKET));
  }
}

export function onOpenBasket(listener: () => void) {
  window.addEventListener(OPEN_BASKET, listener);
  return () => window.removeEventListener(OPEN_BASKET, listener);
}
