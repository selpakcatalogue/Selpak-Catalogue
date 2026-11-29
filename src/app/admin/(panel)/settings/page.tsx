import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings-form";
import { requireStaffPage } from "@/lib/admin";

export const metadata: Metadata = { title: "Store settings" };

export default async function AdminSettings() {
  const { supabase } = await requireStaffPage(true);
  const { data: settings } = await supabase
    .from("store_settings")
    .select("store_name, tagline, hero_title, hero_subtitle, hero_image_path, support_phone, support_email, seller_name, seller_city, announcement, announcement_link, shipping_fee, free_shipping_min, low_stock_threshold, cod_enabled, online_payment_enabled, payment_test_mode")
    .single();

  if (!settings) {
    return (
      <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
        Could not load the settings. Reload the page to try again.
      </p>
    );
  }

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Store settings</h1>
      <SettingsForm settings={{ ...settings, shipping_fee: Number(settings.shipping_fee), free_shipping_min: Number(settings.free_shipping_min) }} />
    </div>
  );
}
