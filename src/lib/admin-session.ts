"use client";

import { useEffect } from "react";
import { readSession, type Session } from "@/lib/session";

export function isAdminSession(session: Session | null) {
  return Boolean(session?.roles.includes("ADMIN"));
}

export function isDeliverySession(session: Session | null) {
  return Boolean(session?.roles.includes("DELIVERY"));
}

/** ADMIN or DELIVERY may enter the workspace shell. */
export function canAccessAdminWorkspace(session: Session | null) {
  return isAdminSession(session) || isDeliverySession(session);
}

export function adminHomeFor(session: Session | null) {
  if (isAdminSession(session)) {
    return "/admin";
  }
  if (isDeliverySession(session)) {
    return "/admin/delivery";
  }
  return "/admin/login";
}

export function canAccessAdminPath(session: Session | null, pathname: string) {
  if (isAdminSession(session)) {
    return true;
  }
  if (isDeliverySession(session)) {
    return pathname === "/admin/delivery" || pathname.startsWith("/admin/delivery/");
  }
  return false;
}

export function safeAdminNext(next?: string | null, session?: Session | null) {
  if (!next || !next.startsWith("/admin") || next.startsWith("//") || next.startsWith("/admin/login")) {
    return adminHomeFor(session ?? null);
  }
  if (session && !canAccessAdminPath(session, next)) {
    return adminHomeFor(session);
  }
  return next;
}

export function useAdminLoader(load: (session: Session | null) => void | Promise<void>) {
  useEffect(() => {
    void load(readSession());
  }, [load]);
}
