import { ShopProvider } from "@/components/providers/shop-provider";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <ShopProvider>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </ShopProvider>
  );
}
