import { CartSkeleton } from "@/components/ui/Skeleton";

export default function CartLoading() {
  return (
    <div className="page-shell">
      <CartSkeleton />
    </div>
  );
}
