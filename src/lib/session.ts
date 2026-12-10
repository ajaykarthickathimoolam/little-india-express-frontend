const ACCESS_TOKEN_KEY = "lie.accessToken";
const REFRESH_TOKEN_KEY = "lie.refreshToken";

export type Session = {
  accessToken: string;
  refreshToken: string;
  roles: string[];
};

export function readSession(): Session | null {
  if (typeof window === "undefined") {
    return null;
  }
  const accessToken = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY);
  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken, roles: rolesOf(accessToken) };
}

export function saveSession(accessToken: string, refreshToken: string) {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearSession() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function accessToken(): string | null {
  return readSession()?.accessToken ?? null;
}

function rolesOf(token: string): string[] {
  const payload = token.split(".")[1];
  if (!payload) {
    return [];
  }
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { roles?: unknown };
    return Array.isArray(json.roles) ? json.roles.filter((role): role is string => typeof role === "string") : [];
  } catch {
    return [];
  }
}
