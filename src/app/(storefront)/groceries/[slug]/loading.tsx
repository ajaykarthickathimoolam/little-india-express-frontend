import { ProductDetailSkeleton } from "@/components/ui/Skeleton";

export default function ProductLoading() {
  return (
    <div className="page-shell">
      <ProductDetailSkeleton />
    </div>
  );
}
