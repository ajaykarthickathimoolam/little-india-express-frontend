import { AccountPanel } from "@/components/account/AccountPanel";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <AccountPanel nextPath={next ?? null} mode="account" />;
}
