import { GroceryCatalogue } from "@/components/store/GroceryCatalogue";

export default async function GroceriesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { category, q } = await searchParams;
  return (
    <div className="page-shell">
      <GroceryCatalogue initialCategory={category || null} initialQuery={q || ""} />
    </div>
  );
}
