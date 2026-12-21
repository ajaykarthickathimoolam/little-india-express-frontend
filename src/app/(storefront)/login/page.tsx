import { AccountPanel } from "@/components/account/AccountPanel";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <AccountPanel nextPath={next ?? null} mode="login" />;
}
