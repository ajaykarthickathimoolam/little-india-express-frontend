import { ProductGridSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function GroceriesLoading() {
  return (
    <div className="page-shell" role="status" aria-live="polite" aria-label="Loading groceries">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-11 w-full max-w-xl" />
      <ProductGridSkeleton />
    </div>
  );
}
