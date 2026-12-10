import { BasketDrawer } from "@/components/store/BasketDrawer";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col font-sans">
      <StorefrontHeader />
      <main className="flex-1">{children}</main>
      <StorefrontFooter />
      <BasketDrawer />
    </div>
  );
}
