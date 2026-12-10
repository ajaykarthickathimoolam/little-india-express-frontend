const PENDING_ADD_KEY = "lie.pendingAdd";

export type PendingAdd = {
  variantId: string;
  productName: string;
  label: string;
  returnTo: string;
};

export function safeNextPath(next?: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return null;
  }
  return next;
}

export function signInHref(next?: string | null) {
  const path = safeNextPath(next);
  return path ? `/account?next=${encodeURIComponent(path)}` : "/account";
}

export function currentPath() {
  if (typeof window === "undefined") {
    return "/groceries";
  }
  return `${window.location.pathname}${window.location.search}`;
}

export function savePendingAdd(item: PendingAdd) {
  sessionStorage.setItem(PENDING_ADD_KEY, JSON.stringify(item));
}

export function peekPendingAdd(): PendingAdd | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = sessionStorage.getItem(PENDING_ADD_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PendingAdd;
    if (!parsed.variantId || !parsed.returnTo) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function takePendingAdd(): PendingAdd | null {
  const pending = peekPendingAdd();
  sessionStorage.removeItem(PENDING_ADD_KEY);
  return pending;
}
