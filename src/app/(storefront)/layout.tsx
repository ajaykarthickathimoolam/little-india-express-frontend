import { BasketDrawer } from "@/components/store/BasketDrawer";
import { PaymentOptionsProvider } from "@/components/store/PaymentOptions";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontWaveBackground } from "@/components/ui/StorefrontWaveBackground";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <PaymentOptionsProvider>
      <div className="india-page-wash flex min-h-screen flex-col overflow-x-clip font-sans">
        <StorefrontHeader />
        <main className="relative flex-1">
          <StorefrontWaveBackground />
          <div className="relative z-10">{children}</div>
        </main>
        <StorefrontFooter />
        <BasketDrawer />
      </div>
    </PaymentOptionsProvider>
  );
}
