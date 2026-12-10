import { OrdersPanel } from "@/components/store/OrdersPanel";

export default async function OrderDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return (
    <div className="page-shell">
      <OrdersPanel orderId={orderId} />
    </div>
  );
}
