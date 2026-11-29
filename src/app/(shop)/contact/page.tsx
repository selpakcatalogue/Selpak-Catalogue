import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/site/contact-form";
import { getSettings } from "@/lib/catalog";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const seller = settings.seller_name ?? settings.store_name;
  return {
    title: "Contact us",
    description: `Contact ${seller}${settings.seller_city ? `, ${settings.seller_city}` : ""} for help with your order.`,
    alternates: { canonical: "/contact" },
  };
}

export default async function ContactPage() {
  const settings = await getSettings();
  const seller = settings.seller_name ?? settings.store_name;
  const phone = settings.support_phone?.replace(/\s+/g, "");

  return (
    <div className="shell py-8">
      <nav aria-label="Breadcrumb" className="mb-2 text-[13px] text-muted-foreground">
        <Link href="/" className="hover:underline">
          Home
        </Link>
        <span aria-hidden> / </span>
        Contact us
      </nav>
      <h1 className="mb-4 text-[clamp(24px,3vw,32px)] font-bold">Contact us</h1>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="grid gap-4">
          <div className="panel p-5">
            <p className="eyebrow">Sold by</p>
            <h2 className="mb-3 mt-1.5 text-[clamp(21px,2.4vw,28px)] font-bold">{seller}</h2>
            <table className="w-full text-sm">
              <tbody>
                {settings.seller_city && (
                  <tr className="border-b">
                    <th scope="row" className="w-[42%] py-2.5 text-left font-medium text-muted-foreground">
                      City
                    </th>
                    <td className="py-2.5 font-semibold text-ink">{settings.seller_city}</td>
                  </tr>
                )}
                {settings.support_phone && (
                  <tr className="border-b">
                    <th scope="row" className="w-[42%] py-2.5 text-left font-medium text-muted-foreground">
                      Phone
                    </th>
                    <td className="py-2.5 font-semibold">
                      <a href={`tel:${phone}`} className="text-primary hover:underline">
                        {settings.support_phone}
                      </a>
                    </td>
                  </tr>
                )}
                {settings.support_email && (
                  <tr className="border-b">
                    <th scope="row" className="w-[42%] py-2.5 text-left font-medium text-muted-foreground">
                      Email
                    </th>
                    <td className="py-2.5 font-semibold">
                      <a href={`mailto:${settings.support_email}`} className="text-primary hover:underline">
                        {settings.support_email}
                      </a>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {phone && (
              <a href={`tel:${phone}`} className="mt-4 inline-flex h-11 items-center rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground hover:bg-blue-700">
                Call now
              </a>
            )}
          </div>

          <div className="panel p-5">
            <h2 className="text-[17px] font-semibold">Need help with an order?</h2>
            <p className="mb-3.5 mt-1.5 text-muted-foreground">Check the status of your order or cancel it from your account.</p>
            <Link href="/account/orders" className="inline-flex h-11 items-center rounded-full border-[1.5px] border-primary bg-card px-5 text-[15px] font-semibold text-blue-700 hover:bg-secondary">
              Go to my orders
            </Link>
          </div>
        </div>

        <ContactForm />
      </div>
    </div>
  );
}
