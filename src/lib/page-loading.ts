type Listener = () => void;

let navigating = false;
let processes = 0;
let navigationHref = "";
let safetyTimer = 0;
const listeners = new Set<Listener>();
let emitQueued = false;

function emit() {
  if (emitQueued) {
    return;
  }
  emitQueued = true;
  // Next.js updates history from useInsertionEffect. Notifying React there schedules a render and throws.
  queueMicrotask(() => {
    emitQueued = false;
    listeners.forEach((listener) => listener());
  });
}

export function isPageLoading() {
  return navigating || processes > 0;
}

export function subscribePageLoading(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startNavigation() {
  if (typeof window === "undefined") {
    return;
  }
  navigating = true;
  navigationHref = window.location.href;
  window.clearTimeout(safetyTimer);
  safetyTimer = window.setTimeout(() => {
    navigating = false;
    emit();
  }, 8000);
  emit();
}

export function stopNavigation() {
  if (!navigating) {
    return;
  }
  navigating = false;
  window.clearTimeout(safetyTimer);
  emit();
}

export function navigationStartedFrom() {
  return navigationHref;
}

export function startProcess() {
  if (typeof window === "undefined") {
    return;
  }
  processes += 1;
  emit();
}

export function stopProcess() {
  processes = Math.max(0, processes - 1);
  emit();
}

let installed = false;

export function installNavigationLoading() {
  if (installed || typeof window === "undefined") {
    return;
  }
  installed = true;

  const wrap = (original: History["pushState"]) =>
    function patched(this: History, data: unknown, unused: string, url?: string | URL | null) {
      if (url != null) {
        const next = new URL(String(url), window.location.href);
        if (next.pathname !== window.location.pathname || next.search !== window.location.search) {
          startNavigation();
        }
      }
      return original.call(this, data, unused, url);
    };

  history.pushState = wrap(history.pushState.bind(history));
  history.replaceState = wrap(history.replaceState.bind(history));
  window.addEventListener("popstate", () => {
    startNavigation();
  });
}
