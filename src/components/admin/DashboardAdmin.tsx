"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ApiError, getDashboard, getSalesReport, type DailySales, type DashboardStats } from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { StoreConnection } from "@/components/store/StoreConnection";
import { AdminStatsSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { formatCents } from "@/lib/money";
import type { Session } from "@/lib/session";

export function DashboardAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [sales, setSales] = useState<DailySales[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setStats(null);
      setSales([]);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const [nextStats, nextSales] = await Promise.all([getDashboard(), getSalesReport(14).catch(() => [] as DailySales[])]);
      setStats(nextStats);
      setSales(nextSales);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Dashboard could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  const maxSales = Math.max(...sales.map((row) => row.salesMinor), 1);

  return (
    <div className="flex flex-col gap-8">
      <header className="relative overflow-hidden rounded-xl bg-[#0b1a33] px-5 py-8 sm:px-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-taj.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[center_38%] md:inset-y-0 md:left-auto md:right-0 md:w-[62%]"
        />
        <div className="relative z-[1] max-w-xl">
          <p className="font-label text-label-sm uppercase tracking-[0.18em] text-[#ffe1b0] [text-shadow:0_2px_14px_rgba(11,26,51,0.7)]">Owner workspace</p>
          <h1 className="mt-2 font-headline text-headline-lg text-white [text-shadow:0_2px_18px_rgba(11,26,51,0.72)]">Dashboard</h1>
          <p className="mt-2 max-w-prose font-body text-body-lg text-white [text-shadow:0_2px_14px_rgba(11,26,51,0.7)]">
            Today&apos;s orders and open COD cash from reporting projections.
          </p>
        </div>
      </header>
      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {isAdmin && pending && !stats && (
        <>
          <AdminStatsSkeleton />
          <section className="card p-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-6 h-40 w-full" />
          </section>
        </>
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
      {isAdmin && sales.length > 0 && (
        <section className="card p-6">
          <h2 className="font-headline text-headline-sm text-navy">Sales Overview</h2>
          <p className="mt-1 font-body text-body-sm text-muted">Last {sales.length} days from the sales report.</p>
          <div className="mt-6 flex h-40 items-end gap-2">
            {sales.map((row) => (
              <div key={row.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                <div
                  className="w-full rounded-t-md bg-primary"
                  style={{ height: `${Math.max(8, Math.round((row.salesMinor / maxSales) * 120))}px` }}
                  title={`${row.day}: ${formatCents(row.salesMinor)}`}
                />
                <span className="truncate font-body text-[10px] text-muted">{row.day.slice(5)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      {isAdmin && (
        <p className="font-body text-body-md">
          <Link href="/admin/reports" className="text-primary underline">
            Open sales and COD reports
          </Link>
        </p>
      )}
      <StoreConnection />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-5">
      <p className="font-label text-label-md text-muted">{label}</p>
      <p className="mt-2 font-headline text-headline-sm tabular-nums text-navy">{value}</p>
    </div>
  );
}
