import { TrackingSkeleton } from "@/components/ui/Skeleton";

export default function TrackLoading() {
  return (
    <div className="page-shell">
      <TrackingSkeleton />
    </div>
  );
}
