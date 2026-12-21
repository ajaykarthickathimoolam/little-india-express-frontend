"use client";

import { useCallback, useState } from "react";
import {
  ApiError,
  getCodReport,
  getSalesReport,
  type CodReportRow,
  type DailySales,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import { formatCents } from "@/lib/money";
import type { Session } from "@/lib/session";

function codStatusLabel(status: string) {
  if (status === "PAYMENT_DUE") {
    return "Still to collect";
  }
  if (status === "COLLECTED_PENDING_RECONCILIATION") {
    return "Needs settling";
  }
  if (status === "RECONCILED") {
    return "Settled";
  }
  if (status === "DISCREPANCY") {
    return "Amount mismatch";
  }
  return status;
}

function outcomeLabel(outcome: string | null) {
  if (!outcome) {
    return null;
  }
  if (outcome === "MATCHED") {
    return "Matched";
  }
  if (outcome === "SHORT") {
    return "Short";
  }
  if (outcome === "OVER") {
    return "Over";
  }
  return outcome;
}

export function ReportsAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [sales, setSales] = useState<DailySales[]>([]);
  const [cod, setCod] = useState<CodReportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setSales([]);
      setCod([]);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const [nextSales, nextCod] = await Promise.all([getSalesReport(14), getCodReport()]);
      setSales(nextSales);
      setCod(nextCod);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Reports could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  const salesTotal = sales.reduce((sum, row) => sum + row.salesMinor, 0);
  const orderTotal = sales.reduce((sum, row) => sum + row.orderCount, 0);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Reports</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Quick view of recent sales and cash-on-delivery amounts that still need attention.
        </p>
      </header>

      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      {isAdmin && (
        <>
          <section className="card p-gutter-lg">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-sm">Sales last 14 days</h2>
                <p className="mt-1 font-body text-body-md text-on-surface/80">Orders placed each day and their totals.</p>
              </div>
              {sales.length > 0 && (
                <p className="font-body text-body-md text-on-surface">
                  {orderTotal} orders · <span className="font-mono tabular-nums text-primary">{formatCents(salesTotal)}</span>
                </p>
              )}
            </div>

            {pending && sales.length === 0 ? (
              <div className="mt-4">
                <AdminTableSkeleton rows={5} />
              </div>
            ) : sales.length === 0 ? (
              <p className="mt-3 font-body text-body-md text-on-surface/70">No sales recorded yet.</p>
            ) : (
              <div className="admin-table-wrap mt-4">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Orders</th>
                      <th>Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((row) => (
                      <tr key={row.day}>
                        <td>{row.day}</td>
                        <td className="font-mono tabular-nums">{row.orderCount}</td>
                        <td className="font-headline text-title-md tabular-nums text-primary">
                          {formatCents(row.salesMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card p-gutter-lg">
            <h2 className="font-headline text-headline-sm">Open cash-on-delivery</h2>
            <p className="mt-1 font-body text-body-md text-on-surface/80">
              Cash still to collect, or collected cash that still needs settling on COD &amp; Cash.
            </p>

            {pending && cod.length === 0 ? (
              <div className="mt-4">
                <AdminTableSkeleton rows={4} />
              </div>
            ) : cod.length === 0 ? (
              <p className="mt-3 font-body text-body-md text-on-surface/70">No open cash items right now.</p>
            ) : (
              <div className="admin-table-wrap mt-4">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Status</th>
                      <th>Expected</th>
                      <th>Collected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cod.map((row) => (
                      <tr key={row.paymentId}>
                        <td className="font-headline text-title-md">{row.orderNumber}</td>
                        <td>
                          <div className="flex flex-col gap-1">
                            <span className="font-label text-label-md">{codStatusLabel(row.status)}</span>
                            {outcomeLabel(row.reconcileOutcome) && (
                              <span className="font-label text-label-sm text-on-surface/70">
                                {outcomeLabel(row.reconcileOutcome)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="font-mono tabular-nums">{formatCents(row.amountDueMinor)}</td>
                        <td className="font-mono tabular-nums">
                          {row.amountCollectedMinor != null ? formatCents(row.amountCollectedMinor) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

    </div>
  );
}
