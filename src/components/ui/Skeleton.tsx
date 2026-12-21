export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`skeleton block ${className}`} aria-hidden="true" />;
}

export function PageSkeleton({ label = "Loading page" }: { label?: string }) {
  return (
    <div className="page-shell" role="status" aria-live="polite" aria-label={label}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-10 w-64 max-w-full" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading home">
      <Skeleton className="h-[62vh] w-full rounded-none sm:h-[70vh]" />
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-start gap-3">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-8">
        <Skeleton className="h-8 w-56" />
        <CategoryGridSkeleton />
        <Skeleton className="h-8 w-52" />
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}

export function CategoryGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className="flex gap-4 overflow-hidden" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <li key={index} className="flex w-[4.75rem] shrink-0 flex-col items-center gap-2">
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="h-3 w-14" />
        </li>
      ))}
    </ul>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden="true">
      <Skeleton className="h-28 w-full rounded-none sm:h-44" />
      <div className="flex flex-col gap-3 p-3 sm:p-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-16" />
        <div className="flex items-center justify-between pt-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-9 w-24 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <li key={index}>
          <ProductCardSkeleton />
        </li>
      ))}
    </ul>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="flex flex-col gap-8" role="status" aria-live="polite" aria-label="Loading product">
      <Skeleton className="h-4 w-48" />
      <div className="grid gap-8 lg:grid-cols-2">
        <Skeleton className="h-[22rem] w-full rounded-xl sm:h-[28rem]" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-64 max-w-full" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-10 w-32" />
          <div className="flex gap-3">
            <Skeleton className="h-11 w-32 rounded-md" />
            <Skeleton className="h-11 w-28 rounded-md" />
          </div>
        </div>
      </div>
      <div className="card p-6">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-4 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-3/4" />
      </div>
    </div>
  );
}

export function CartSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]" role="status" aria-live="polite" aria-label="Loading cart">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-64" />
        <div className="card divide-y divide-outline overflow-hidden">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex gap-4 p-5">
              <Skeleton className="h-20 w-20 rounded-md" />
              <div className="flex flex-1 flex-col gap-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="card h-fit p-6">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="mt-4 h-4 w-full" />
        <Skeleton className="mt-4 h-6 w-full" />
        <Skeleton className="mt-5 h-11 w-full rounded-md" />
      </div>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="flex flex-col gap-8" role="status" aria-live="polite" aria-label="Loading checkout">
      <div className="flex gap-3">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="card flex flex-col gap-4 p-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-11 w-32 rounded-md" />
        </div>
        <div className="card h-fit p-6">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="mt-4 h-12 w-full" />
          <Skeleton className="mt-3 h-12 w-full" />
          <Skeleton className="mt-4 h-6 w-full" />
        </div>
      </div>
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div className="page-shell" role="status" aria-live="polite" aria-label="Loading account">
      <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
        <div className="card h-fit p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-36" />
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-9 w-48" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card flex flex-col gap-4 p-6">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-32" />
            </div>
            <div className="card flex flex-col gap-4 p-6">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrdersSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-live="polite" aria-label="Loading orders">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-4 w-72 max-w-full" />
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="card flex items-center justify-between p-5">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </div>
  );
}

export function TrackingSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite" aria-label="Loading tracking">
      <Skeleton className="h-9 w-52" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-24 w-full rounded-xl" />
        ))}
      </div>
      <div className="card overflow-hidden">
        <Skeleton className="h-24 w-full rounded-none" />
        <div className="flex flex-col gap-4 p-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex gap-4">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ConfirmationSkeleton() {
  return (
    <div className="card flex flex-col items-center gap-4 px-6 py-12" role="status" aria-live="polite" aria-label="Loading confirmation">
      <Skeleton className="h-16 w-16 rounded-full" />
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-4 w-40" />
      <div className="mt-4 flex gap-3">
        <Skeleton className="h-11 w-32 rounded-md" />
        <Skeleton className="h-11 w-40 rounded-md" />
      </div>
    </div>
  );
}

export function AdminPageSkeleton({ label = "Loading workspace" }: { label?: string }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite" aria-label={label}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <AdminStatsSkeleton />
      <AdminTableSkeleton />
    </div>
  );
}

export function AdminStatsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card p-5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-3 h-7 w-20" />
        </div>
      ))}
    </div>
  );
}

export function AdminTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="admin-table-wrap" aria-hidden="true">
      <div className="flex flex-col gap-0">
        <div className="flex gap-4 bg-surface px-4 py-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="ml-auto h-4 w-16" />
        </div>
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 border-t border-outline px-4 py-3">
            <Skeleton className="h-10 w-10 rounded-md" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="ml-auto h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <li key={index} className="card flex items-center justify-between px-5 py-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-24" />
        </li>
      ))}
    </ul>
  );
}

export function DrawerSkeleton() {
  return (
    <div className="flex flex-col gap-4 py-2" role="status" aria-live="polite" aria-label="Loading cart">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex gap-3 border-b border-outline py-4">
          <Skeleton className="h-16 w-16 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
