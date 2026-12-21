import { OrdersSkeleton } from "@/components/ui/Skeleton";

export default function OrdersLoading() {
  return (
    <div className="page-shell">
      <OrdersSkeleton />
    </div>
  );
}
