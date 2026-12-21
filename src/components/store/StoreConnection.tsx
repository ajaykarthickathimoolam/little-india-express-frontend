"use client";

import { useEffect, useState } from "react";
import { ApiError, getHealth, type HealthResponse } from "@/lib/api";
import { Skeleton } from "@/components/ui/Skeleton";

type Status =
  | { state: "loading" }
  | { state: "connected"; health: HealthResponse }
  | { state: "error"; message: string };

export function StoreConnection() {
  const [status, setStatus] = useState<Status>({ state: "loading" });

  useEffect(() => {
    let active = true;
    getHealth()
      .then((health) => {
        if (active) setStatus({ state: "connected", health });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof ApiError ? error.message : "The store service could not be reached.";
        setStatus({ state: "error", message });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card p-5" aria-live="polite">
      <h2 className="font-headline text-headline-sm text-primary">Store connection</h2>
      {status.state === "loading" && (
        <div className="mt-3 flex flex-col gap-2" role="status" aria-label="Checking the store service">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-4 w-32" />
        </div>
      )}
      {status.state === "connected" && (
        <p className="mt-2 font-body text-body-md text-on-surface-card">
          Connected to <span className="font-mono text-mono-md">{status.health.service}</span>
          <span className="ml-2 inline-flex rounded-full bg-primary px-2 py-0.5 font-body text-label-sm text-on-primary">
            {status.health.status}
          </span>
        </p>
      )}
      {status.state === "error" && (
        <p className="mt-2 font-body text-body-md text-on-surface-card">
          <span className="mr-2 inline-flex rounded-full bg-secondary px-2 py-0.5 font-body text-label-sm text-on-secondary">
            Unavailable
          </span>
          {status.message}
        </p>
      )}
    </section>
  );
}
