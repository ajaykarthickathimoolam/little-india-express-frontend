import { Skeleton } from "@/components/ui/Skeleton";

export default function AdminLoginLoading() {
  return (
    <div className="admin-shell flex min-h-screen items-center justify-center bg-surface px-4" role="status" aria-live="polite" aria-label="Loading sign in">
      <div className="card flex w-full max-w-md flex-col gap-4 p-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
    </div>
  );
}
