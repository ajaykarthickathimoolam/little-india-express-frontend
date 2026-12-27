import { CategoryGridSkeleton } from "@/components/ui/Skeleton";

export default function CategoriesLoading() {
  return (
    <div className="page-shell" role="status" aria-live="polite" aria-label="Loading categories">
      <CategoryGridSkeleton count={8} />
    </div>
  );
}
