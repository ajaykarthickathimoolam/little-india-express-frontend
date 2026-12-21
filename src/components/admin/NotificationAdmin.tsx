"use client";

import { useCallback, useState } from "react";
import { ApiError, listAdminNotifications, type NotificationMessage } from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

export function NotificationAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<NotificationMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setItems([]);
      return;
    }
    setPending(true);
    setError(null);
    try {
      setItems(await listAdminNotifications());
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Notifications could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg">Notifications</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Shopper messages generated from order and delivery events. Sends use a local stub channel for now.
        </p>
      </header>
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {isAdmin && (
        <>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={() => void load(session)}
              className="rounded border border-outline bg-surface-card px-4 py-2 font-body text-label-md disabled:opacity-50"
            >
              Refresh
            </button>
          </div>
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.notificationId} className="card p-gutter-md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-headline text-title-md">{item.subject}</p>
                    <p className="mt-1 font-body text-body-md text-on-surface/80">
                      {item.eventType} · {item.status}
                      {item.orderNumber ? ` · ${item.orderNumber}` : ""}
                    </p>
                    <p className="mt-1 font-body text-body-sm text-on-surface/70">
                      To {item.recipient} · {new Date(item.createdAt).toLocaleString()}
                    </p>
                    <p className="mt-2 max-w-prose font-body text-body-md text-on-surface/80">{item.body}</p>
                  </div>
                  <span className="font-body text-label-md">{item.channel}</span>
                </div>
              </li>
            ))}
          </ul>
          {pending && items.length === 0 && <ListSkeleton />}
          {items.length === 0 && !pending && (
            <p className="font-body text-body-md text-on-surface/70">No notifications yet. Place an order to generate one.</p>
          )}
        </>
      )}
    </div>
  );
}
