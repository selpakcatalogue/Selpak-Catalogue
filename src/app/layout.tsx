import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { getSettings } from "@/lib/catalog";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", variable: "--font-display" });
const body = Instrument_Sans({ subsets: ["latin"], display: "swap", variable: "--font-body" });

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const description =
    settings.hero_subtitle ?? settings.tagline ?? `Shop home essentials online at ${settings.store_name}.`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${settings.store_name}: ${settings.tagline ?? "home essentials online"}`, template: `%s | ${settings.store_name}` },
    description,
    openGraph: { type: "website", siteName: settings.store_name, locale: "en_IN", description },
  };
}

export const viewport: Viewport = { themeColor: "#16246f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
