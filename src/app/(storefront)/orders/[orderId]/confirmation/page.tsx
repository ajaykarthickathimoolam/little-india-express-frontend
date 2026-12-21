import { OrderConfirmation } from "@/components/store/OrderConfirmation";

export default async function OrderConfirmationPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return (
    <div className="page-shell">
      <OrderConfirmation orderId={orderId} />
    </div>
  );
}
