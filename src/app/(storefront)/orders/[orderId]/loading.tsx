import { OrdersSkeleton } from "@/components/ui/Skeleton";

export default function OrderDetailLoading() {
  return (
    <div className="page-shell">
      <OrdersSkeleton />
    </div>
  );
}
