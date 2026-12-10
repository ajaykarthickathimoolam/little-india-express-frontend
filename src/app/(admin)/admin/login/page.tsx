import { AdminLoginPanel } from "@/components/admin/AdminLoginPanel";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <AdminLoginPanel nextPath={next ?? null} />;
}
