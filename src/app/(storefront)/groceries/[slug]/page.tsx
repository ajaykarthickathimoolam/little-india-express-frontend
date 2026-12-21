import { ProductDetail } from "@/components/store/ProductDetail";

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="page-shell">
      <ProductDetail slug={slug} />
    </div>
  );
}
