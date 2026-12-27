"use client";

import { useCallback, useState } from "react";
import { ApiError, listAuditEntries, type AuditEntry } from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

const filters = ["", "PRICE_CHANGE", "STOCK_CHANGE", "ORDER_STATUS", "PAYMENT", "COD_CASH", "STAFF_ROLE", "PRODUCT_PUBLISH"];

export function AuditAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null, action = filter) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setItems([]);
      return;
    }
    setPending(true);
    setError(null);
    try {
      setItems(await listAuditEntries(action || undefined));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Audit log could not be loaded.");
    } finally {
      setPending(false);
    }
  }, [filter]);

  useAdminLoader(load);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg">Audit</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Sensitive actions projected from domain events: prices, stock, orders, COD cash, and staff roles.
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
            {filters.map((action) => (
              <button
                key={action || "ALL"}
                type="button"
                onClick={() => {
                  setFilter(action);
                  void load(session, action);
                }}
                className={`rounded border px-4 py-1.5 font-body text-label-md ${
                  filter === action ? "border-primary bg-primary text-on-primary" : "border-outline bg-surface-card"
                }`}
              >
                {action || "All"}
              </button>
            ))}
          </div>
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.auditEntryId} className="rounded-lg border border-outline bg-surface-card p-gutter-md">
                <p className="font-headline text-title-md">{item.summary}</p>
                <p className="mt-1 font-body text-body-md text-on-surface/80">
                  {item.action} · {item.eventType} · {item.aggregateType}/{item.aggregateId}
                </p>
                <p className="mt-1 font-body text-body-sm text-on-surface/70">
                  {new Date(item.occurredAt).toLocaleString()}
                  {item.actorUserId ? ` · actor ${item.actorUserId}` : ""}
                </p>
              </li>
            ))}
          </ul>
          {pending && items.length === 0 && <ListSkeleton />}
          {items.length === 0 && !pending && (
            <p className="font-body text-body-md text-on-surface/70">No audit entries for this filter.</p>
          )}
        </>
      )}
    </div>
  );
}
