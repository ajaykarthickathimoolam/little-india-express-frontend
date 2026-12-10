"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ApiError, getDashboard, type DashboardStats } from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { StoreConnection } from "@/components/store/StoreConnection";
import { formatCents } from "@/lib/money";
import type { Session } from "@/lib/session";

export function DashboardAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setStats(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      setStats(await getDashboard());
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Dashboard could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Owner workspace</p>
        <h1 className="mt-2 font-headline text-headline-lg text-primary">Good morning.</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
          Today&apos;s orders and open COD cash from reporting projections.
        </p>
      </header>
      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {isAdmin && stats && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Orders placed today" value={String(stats.ordersPlacedToday)} />
          <Stat label="Delivered today" value={String(stats.ordersDeliveredToday)} />
          <Stat label="Sales today" value={formatCents(stats.salesTodayMinor)} />
          <Stat
            label="COD still due"
            value={`${stats.openCodDueCount} · ${formatCents(stats.openCodDueMinor)}`}
          />
          <Stat
            label="COD awaiting reconcile"
            value={`${stats.codPendingReconcileCount} · ${formatCents(stats.codPendingReconcileMinor)}`}
          />
          <Stat label="COD discrepancies" value={String(stats.codDiscrepancyCount)} />
        </div>
      )}
      {isAdmin && (
        <p className="font-body text-body-md">
          <Link href="/admin/reports" className="text-primary underline">
            Open sales and COD reports
          </Link>
        </p>
      )}
      {pending && <p className="font-body text-body-md">Working…</p>}
      <StoreConnection />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-5">
      <p className="font-label text-label-md text-muted">{label}</p>
      <p className="mt-2 font-headline text-headline-sm tabular-nums">{value}</p>
    </div>
  );
}
