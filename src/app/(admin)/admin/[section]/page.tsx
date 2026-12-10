const titles: Record<string, string> = {
  products: "Products",
  categories: "Categories",
  orders: "Orders",
  fulfilment: "Fulfilment",
  delivery: "Delivery",
  payments: "Payments",
  cod: "COD and cash",
  notifications: "Notifications",
  reports: "Reports",
  customers: "Customers",
  staff: "Staff and roles",
  audit: "Audit",
};

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const title = titles[section] ?? "Store operations";

  return (
    <section className="card p-gutter-xl">
      <h1 className="font-headline text-headline-md text-on-surface-card">{title}</h1>
      <p className="mt-3 max-w-prose font-body text-body-lg text-on-surface-card/80">
        This section is reserved. Catalogue through reporting, notifications, audit, and staff roles are live elsewhere in
        admin.
      </p>
    </section>
  );
}
