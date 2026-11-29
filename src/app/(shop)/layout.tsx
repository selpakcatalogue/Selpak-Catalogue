import { Suspense } from "react";
import { ShopProvider } from "@/components/providers/shop-provider";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { BottomNav } from "@/components/site/header-actions";

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <ShopProvider>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      {/* Space so the phone bottom bar never covers the end of the page. */}
      <div className="h-14 md:hidden" aria-hidden />
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </ShopProvider>
  );
}
