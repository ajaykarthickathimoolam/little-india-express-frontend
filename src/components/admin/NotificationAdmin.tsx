"use client";

import { useCallback, useState } from "react";
import {
  ApiError,
  getNotificationChannels,
  listAdminNotifications,
  type NotificationChannelStatus,
  type NotificationMessage,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

export function NotificationAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<NotificationMessage[]>([]);
  const [channels, setChannels] = useState<NotificationChannelStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setItems([]);
      setChannels(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const [nextItems, nextChannels] = await Promise.all([listAdminNotifications(), getNotificationChannels()]);
      setItems(nextItems);
      setChannels(nextChannels);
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
          Order and delivery messages sent by email and SMS. Local mode records each message without sending it.
        </p>
      </header>
      {channels && (
        <div className="grid gap-3 sm:grid-cols-2">
          <ChannelCard
            label="Email"
            enabled={channels.mailEnabled}
            provider={channels.mailProvider}
            liveHint="Sending through the configured mail provider."
            localHint="Mail is off. Messages are stored here and logged."
          />
          <ChannelCard
            label="SMS"
            enabled={channels.smsEnabled}
            provider={channels.smsProvider}
            liveHint="Sending through the configured SMS provider."
            localHint="SMS is off. Messages are stored here and logged."
          />
        </div>
      )}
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
                    {item.detail && (
                      <p className="mt-1 font-body text-body-sm text-on-surface/70">{item.detail}</p>
                    )}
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

function ChannelCard({
  label,
  enabled,
  provider,
  liveHint,
  localHint,
}: {
  label: string;
  enabled: boolean;
  provider: string;
  liveHint: string;
  localHint: string;
}) {
  return (
    <section className="card p-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-headline text-title-md">{label}</h2>
        <span className={`rounded-full px-2.5 py-1 font-label text-label-sm ${enabled ? "bg-secondary/10 text-secondary" : "bg-surface text-muted"}`}>
          {enabled ? provider : "Local log"}
        </span>
      </div>
      <p className="mt-2 font-body text-body-sm text-on-surface/80">{enabled ? liveHint : localHint}</p>
    </section>
  );
}
