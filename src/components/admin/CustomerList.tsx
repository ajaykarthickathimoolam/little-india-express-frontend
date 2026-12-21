"use client";

import { useCallback, useState } from "react";
import { ApiError, listCustomers, type CustomerSummary } from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

export function CustomerList() {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async (session: Session | null) => {
    if (!session?.roles.includes("ADMIN")) {
      setCustomers([]);
      setError(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      setCustomers(await listCustomers());
    } catch (caught) {
      setCustomers([]);
      setError(caught instanceof ApiError ? caught.message : "The customer list could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Customers</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Shoppers who have registered. This list is read-only.
        </p>
      </header>
      {pending && customers.length === 0 && <ListSkeleton />}
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {customers.length > 0 && (
        <ul className="flex flex-col gap-3">
          {customers.map((customer) => (
            <li key={customer.customerId} className="card p-gutter-lg">
              <p className="font-headline text-title-md">{customer.fullName}</p>
              <p className="mt-1 font-body text-body-md text-on-surface/80">{customer.email}</p>
              {customer.phone && <p className="font-mono text-mono-sm text-on-surface/70">{customer.phone}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
