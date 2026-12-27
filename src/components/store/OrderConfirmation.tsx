"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, getMyOrder, type Order } from "@/lib/api";
import { formatCents } from "@/lib/money";
import { readSession } from "@/lib/session";
import { signInHref } from "@/lib/auth-redirect";
import { useRouter } from "next/navigation";
import { ConfirmationSkeleton } from "@/components/ui/Skeleton";

export function OrderConfirmation({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!readSession()) {
      router.replace(signInHref(`/orders/${orderId}/confirmation`));
      return;
    }
    getMyOrder(orderId)
      .then(setOrder)
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : "The order could not be loaded.");
      });
  }, [orderId, router]);

  if (error) {
    return (
      <section className="card p-8 text-center">
        <h1 className="font-headline text-headline-md text-navy">Order not found</h1>
        <p className="mt-3 font-body text-body-lg text-muted">{error}</p>
        <Link href="/orders" className="btn-primary mt-6 inline-flex">
          View orders
        </Link>
      </section>
    );
  }

  if (!order) {
    return <ConfirmationSkeleton />;
  }

  return (
    <section className="relative overflow-hidden rounded-xl bg-white px-6 py-12 text-center shadow-card">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-white">
        <span className="material-symbols-outlined text-[2rem]" aria-hidden="true">
          check
        </span>
      </div>
      <h1 className="mt-5 font-headline text-headline-lg text-navy">Thank You!</h1>
      <p className="mt-2 font-body text-body-lg text-muted">Your order has been placed successfully.</p>
      <p className="mt-4 font-label text-label-lg text-navy">Order Number: {order.orderNumber}</p>
      <p className="mt-1 font-body text-body-md text-muted">Total {formatCents(order.totalMinor)}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={`/track`} className="btn-primary">
          Track Order
        </Link>
        <Link href="/groceries" className="btn-ghost">
          Continue Shopping
        </Link>
      </div>
    </section>
  );
}
