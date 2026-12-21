"use client";

import { useCallback, useState } from "react";
import { ApiError, listAdminPayments, type Payment } from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import { formatCents } from "@/lib/money";
import type { Session } from "@/lib/session";

type PaymentStatus =
  | "PAYMENT_DUE"
  | "AUTHORIZED"
  | "COLLECTED_PENDING_RECONCILIATION"
  | "RECONCILED"
  | "DISCREPANCY";

const statusFilters: { value: "" | PaymentStatus; label: string }[] = [
  { value: "", label: "All payments" },
  { value: "PAYMENT_DUE", label: "Still due" },
  { value: "AUTHORIZED", label: "Online paid" },
  { value: "COLLECTED_PENDING_RECONCILIATION", label: "Cash collected" },
  { value: "RECONCILED", label: "Settled" },
  { value: "DISCREPANCY", label: "Amount mismatch" },
];

const statusCopy: Record<PaymentStatus, { label: string; hint: string; className: string }> = {
  PAYMENT_DUE: {
    label: "Still due",
    hint: "Money has not been collected yet. For COD, this clears after delivery.",
    className: "border border-secondary/40 bg-secondary/10 text-secondary",
  },
  AUTHORIZED: {
    label: "Online paid",
    hint: "Online payment is recorded for this order.",
    className: "bg-primary text-on-primary",
  },
  COLLECTED_PENDING_RECONCILIATION: {
    label: "Cash collected",
    hint: "Driver collected cash. Finish handover and settle it on COD & Cash.",
    className: "bg-primary/15 text-primary",
  },
  RECONCILED: {
    label: "Settled",
    hint: "Cash has been checked and matches what was expected.",
    className: "bg-primary text-on-primary",
  },
  DISCREPANCY: {
    label: "Amount mismatch",
    hint: "Collected cash did not match the order total. Review the note on COD & Cash.",
    className: "bg-ink text-on-primary",
  },
};

function asStatus(value: string): PaymentStatus {
  if (value in statusCopy) {
    return value as PaymentStatus;
  }
  return "PAYMENT_DUE";
}

function methodLabel(method: string) {
  return method === "COD" ? "Cash on delivery" : method === "ONLINE" ? "Online payment" : method;
}

export function PaymentAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<Payment[]>([]);
  const [filter, setFilter] = useState<"" | PaymentStatus>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null, status: "" | PaymentStatus = filter) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setItems([]);
      return;
    }
    setPending(true);
    setError(null);
    try {
      setItems(await listAdminPayments(status || undefined));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Payments could not be loaded.");
    } finally {
      setPending(false);
    }
  }, [filter]);

  useAdminLoader(load);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Payments</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          See how each order will be paid. Cash-on-delivery cash is handed in and settled on the COD &amp; Cash page after
          delivery.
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

          {pending && items.length === 0 && <AdminTableSkeleton />}
          {items.length === 0 && !pending && (
            <p className="card p-gutter-md font-body text-body-md text-on-surface/80">No payments in this view yet.</p>
          )}

          {items.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>How they pay</th>
                    <th>Status</th>
                    <th>Area</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const status = asStatus(item.status);
                    return (
                      <tr key={item.paymentId}>
                        <td className="font-headline text-title-md">{item.orderNumber}</td>
                        <td>{methodLabel(item.method)}</td>
                        <td>
                          <div className="flex w-fit flex-col items-start gap-1">
                            <StatusBadge status={status} />
                            {item.handedOver && (
                              <span className="font-label text-label-sm text-on-surface/70">Cash handed to finance</span>
                            )}
                            {item.reconcileOutcome && (
                              <span className="font-label text-label-sm text-on-surface/70">
                                Check result: {outcomeLabel(item.reconcileOutcome)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>{item.region || "—"}</td>
                        <td className="font-headline text-title-md tabular-nums text-primary">
                          {formatCents(item.amountDueMinor)}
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

function outcomeLabel(outcome: string) {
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

function StatusBadge({ status }: { status: PaymentStatus }) {
  const copy = statusCopy[status];
  return (
    <span className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-md ${copy.className}`} title={copy.hint}>
      {copy.label}
    </span>
  );
}
