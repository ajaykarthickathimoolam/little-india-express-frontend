"use client";

import { FormEvent, useCallback, useState } from "react";
import {
  ApiError,
  handOverCod,
  listAdminCod,
  reconcileCod,
  type Payment,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import { formatCents } from "@/lib/money";
import type { Session } from "@/lib/session";

type CodStatus = "PAYMENT_DUE" | "COLLECTED_PENDING_RECONCILIATION" | "RECONCILED" | "DISCREPANCY";

const statusFilters: { value: "" | CodStatus; label: string }[] = [
  { value: "", label: "All cash orders" },
  { value: "PAYMENT_DUE", label: "Still to collect" },
  { value: "COLLECTED_PENDING_RECONCILIATION", label: "Needs settling" },
  { value: "RECONCILED", label: "Settled" },
  { value: "DISCREPANCY", label: "Amount mismatch" },
];

const statusCopy: Record<CodStatus, { label: string; hint: string; action: string; className: string }> = {
  PAYMENT_DUE: {
    label: "Still to collect",
    hint: "Cash will be collected when delivery is marked complete.",
    action: "View details",
    className: "border border-outline bg-surface text-on-surface",
  },
  COLLECTED_PENDING_RECONCILIATION: {
    label: "Needs settling",
    hint: "Driver has the cash. Hand it to finance, then check the amount matches.",
    action: "Settle cash",
    className: "border border-secondary/40 bg-secondary/10 text-secondary",
  },
  RECONCILED: {
    label: "Settled",
    hint: "Cash has been checked and closed.",
    action: "View details",
    className: "bg-primary text-on-primary",
  },
  DISCREPANCY: {
    label: "Amount mismatch",
    hint: "Collected cash did not match the order total. Review the note.",
    action: "View details",
    className: "bg-ink text-on-primary",
  },
};

function asStatus(value: string): CodStatus {
  if (value in statusCopy) {
    return value as CodStatus;
  }
  return "PAYMENT_DUE";
}

function outcomeLabel(outcome: string | null) {
  if (!outcome) {
    return null;
  }
  if (outcome === "MATCHED") {
    return "Matched expected amount";
  }
  if (outcome === "SHORT") {
    return "Short of expected amount";
  }
  if (outcome === "OVER") {
    return "Over expected amount";
  }
  return outcome;
}

export function CodAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<Payment[]>([]);
  const [detail, setDetail] = useState<Payment | null>(null);
  const [filter, setFilter] = useState<"" | CodStatus>("COLLECTED_PENDING_RECONCILIATION");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null, status: "" | CodStatus = filter) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setItems([]);
      setDetail(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const list = await listAdminCod(status || undefined);
      setItems(list.filter((item) => item.method === "COD"));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Cash-on-delivery payments could not be loaded.");
    } finally {
      setPending(false);
    }
  }, [filter]);

  useAdminLoader(load);

  async function refresh() {
    const list = await listAdminCod(filter || undefined);
    setItems(list.filter((item) => item.method === "COD"));
  }

  async function onHandOver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) {
      return;
    }
    const receivedBy = String(new FormData(event.currentTarget).get("receivedBy") || "");
    setPending(true);
    setError(null);
    try {
      setDetail(await handOverCod(detail.paymentId, receivedBy));
      await refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record cash handover.");
    } finally {
      setPending(false);
    }
  }

  async function onReconcile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) {
      return;
    }
    const form = new FormData(event.currentTarget);
    const dollars = Number(form.get("actualDollars") || "0");
    const note = String(form.get("note") || "");
    const actualMinor = Math.round(dollars * 100);
    setPending(true);
    setError(null);
    try {
      setDetail(await reconcileCod(detail.paymentId, actualMinor, note || undefined));
      await refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not settle the cash amount.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">COD &amp; Cash</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          After a cash order is delivered, hand the cash to finance, then check that the amount matches the order total.
        </p>
      </header>

      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      {isAdmin && (
        <>
          <div className="flex flex-wrap gap-2">
            {statusFilters.map((item) => (
              <button
                key={item.value || "ALL"}
                type="button"
                onClick={() => {
                  setFilter(item.value);
                  void load(session, item.value);
                }}
                className={`rounded-full border px-4 py-1.5 font-body text-label-md ${
                  filter === item.value
                    ? "border-primary bg-primary text-on-primary"
                    : "border-outline bg-surface-card hover:border-primary"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {detail && (
            <section className="card p-gutter-lg">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-label text-label-md uppercase tracking-[0.08em] text-on-surface/70">Cash details</p>
                  <h2 className="mt-1 font-headline text-headline-sm">{detail.orderNumber}</h2>
                  <div className="mt-2">
                    <StatusBadge status={asStatus(detail.status)} />
                  </div>
                  <p className="mt-2 max-w-prose font-body text-body-md text-on-surface/80">
                    {statusCopy[asStatus(detail.status)].hint}
                  </p>
                  <p className="mt-2 font-mono text-mono-md tabular-nums">
                    Expected {formatCents(detail.amountDueMinor)}
                    {detail.amountCollectedMinor != null
                      ? ` · collected ${formatCents(detail.amountCollectedMinor)}`
                      : ""}
                  </p>
                  {detail.handedOver && (
                    <p className="mt-1 font-body text-body-sm text-on-surface/70">Cash handed to finance</p>
                  )}
                  {outcomeLabel(detail.reconcileOutcome) && (
                    <p className="mt-1 font-body text-body-sm text-on-surface/70">
                      {outcomeLabel(detail.reconcileOutcome)}
                    </p>
                  )}
                  {detail.reconcileNote && (
                    <p className="mt-1 font-body text-body-sm text-on-surface/70">Note: {detail.reconcileNote}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="rounded border border-outline px-3 py-2 font-body text-label-md"
                >
                  Close details
                </button>
              </div>

              {detail.status === "COLLECTED_PENDING_RECONCILIATION" && !detail.handedOver && (
                <form onSubmit={onHandOver} className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">Who received the cash</span>
                    <input name="receivedBy" required className="field" placeholder="Finance desk" />
                  </label>
                  <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-label-md">
                    Record cash handover
                  </button>
                </form>
              )}

              {detail.status === "COLLECTED_PENDING_RECONCILIATION" && detail.handedOver && (
                <form onSubmit={onReconcile} className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">Actual cash counted ($)</span>
                    <input
                      name="actualDollars"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      defaultValue={(detail.amountDueMinor / 100).toFixed(2)}
                      className="field font-mono"
                    />
                  </label>
                  <label className="flex min-w-64 flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">Note if short or over</span>
                    <input name="note" className="field" placeholder="Optional unless amount differs" />
                  </label>
                  <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-label-md">
                    Confirm cash amount
                  </button>
                </form>
              )}
            </section>
          )}

          {pending && items.length === 0 && <AdminTableSkeleton />}
          {items.length === 0 && !pending && (
            <p className="card p-gutter-md font-body text-body-md text-on-surface/80">
              No cash-on-delivery payments in this view yet.
            </p>
          )}

          {items.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Expected</th>
                    <th>Collected</th>
                    <th className="w-px">What you can do</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const status = asStatus(item.status);
                    const copy = statusCopy[status];
                    return (
                      <tr
                        key={item.paymentId}
                        className={detail?.paymentId === item.paymentId ? "is-selected" : undefined}
                      >
                        <td className="font-headline text-title-md">{item.orderNumber}</td>
                        <td>
                          <div className="flex w-fit flex-col items-start gap-1">
                            <StatusBadge status={status} />
                            {item.handedOver && status === "COLLECTED_PENDING_RECONCILIATION" && (
                              <span className="font-label text-label-sm text-on-surface/70">Handed over · count next</span>
                            )}
                          </div>
                        </td>
                        <td className="font-mono tabular-nums">{formatCents(item.amountDueMinor)}</td>
                        <td className="font-mono tabular-nums">
                          {item.amountCollectedMinor != null ? formatCents(item.amountCollectedMinor) : "—"}
                        </td>
                        <td className="actions">
                          <button
                            type="button"
                            className={
                              status === "COLLECTED_PENDING_RECONCILIATION"
                                ? "btn-primary px-3 py-1.5 text-label-md"
                                : "inline-flex rounded border border-outline bg-surface px-3 py-1.5 font-label text-label-md text-on-surface hover:border-primary"
                            }
                            onClick={() => setDetail(item)}
                          >
                            {item.handedOver && status === "COLLECTED_PENDING_RECONCILIATION"
                              ? "Confirm cash amount"
                              : copy.action}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

    </div>
  );
}

function StatusBadge({ status }: { status: CodStatus }) {
  const copy = statusCopy[status];
  return (
    <span className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-md ${copy.className}`}>{copy.label}</span>
  );
}
