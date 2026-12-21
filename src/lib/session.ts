const ACCESS_TOKEN_KEY = "lie.accessToken";
const REFRESH_TOKEN_KEY = "lie.refreshToken";

export type Session = {
  accessToken: string;
  refreshToken: string;
  userId: string | null;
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
  return { accessToken, refreshToken, userId: userIdOf(accessToken), roles: rolesOf(accessToken) };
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

function payloadOf(token: string): Record<string, unknown> | null {
  const payload = token.split(".")[1];
  if (!payload) {
    return null;
  }
  try {
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function userIdOf(token: string): string | null {
  const json = payloadOf(token);
  return typeof json?.sub === "string" ? json.sub : null;
}

function rolesOf(token: string): string[] {
  const json = payloadOf(token);
  const roles = json?.roles;
  return Array.isArray(roles) ? roles.filter((role): role is string => typeof role === "string") : [];
}
