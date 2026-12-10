import { GroceryCatalogue } from "@/components/store/GroceryCatalogue";

export default async function GroceriesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  return (
    <div className="page-shell">
      <GroceryCatalogue initialCategory={category || null} />
    </div>
  );
}
