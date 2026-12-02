import type { Metadata } from "next";
import { DeliveryAreaForm, DeliverySettingsForm } from "@/components/admin/delivery-forms";
import { ConfirmSubmit } from "@/components/admin/ui";
import { deleteDeliveryArea } from "@/lib/actions/admin-delivery";
import { requireStaffPage } from "@/lib/admin";
import { deliveryDays } from "@/lib/delivery";

export const metadata: Metadata = { title: "Delivery areas" };

export default async function AdminDelivery() {
  const { supabase } = await requireStaffPage(true);
  const [{ data: settings }, { data: areas, error }] = await Promise.all([
    supabase.from("store_settings").select("delivery_mode, delivery_days_min, delivery_days_max").single(),
    supabase.from("delivery_areas").select("id, prefix, label, is_serviceable, days_min, days_max").order("prefix").limit(500),
  ]);

  if (!settings || error) {
    return (
      <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
        Could not load the delivery settings. Reload the page to try again.
      </p>
    );
  }

  const mode = settings.delivery_mode === "listed" ? "listed" : "everywhere";
  const usual = deliveryDays(settings.delivery_days_min, settings.delivery_days_max);

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Delivery areas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Shoppers type their PIN code on a product page to see whether you deliver there and in how many days. An order to a PIN code you do not reach cannot be placed.
        </p>
      </div>

      <DeliverySettingsForm settings={{ delivery_mode: mode, delivery_days_min: settings.delivery_days_min, delivery_days_max: settings.delivery_days_max }} />
      <DeliveryAreaForm />

      <section aria-labelledby="rules-heading">
        <h2 id="rules-heading" className="mb-3 text-lg font-bold">
          PIN code rules
        </h2>
        {(areas ?? []).length === 0 ? (
          <div className="panel px-6 py-10 text-center">
            <p className="font-heading text-xl font-semibold">No rules yet</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "listed" ? "Nobody can order until you add the PIN codes you deliver to." : `Every PIN code can order, with delivery ${usual}.`}
            </p>
          </div>
        ) : (
          <ul className="panel divide-y px-5">
            {(areas ?? []).map((area) => (
              <li key={area.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    <span className="tabular">{area.prefix}</span>
                    {area.prefix.length < 6 && <span className="font-normal text-muted-foreground"> (all PIN codes starting with {area.prefix})</span>}
                    {area.label && <span className="ml-2 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-blue-700">{area.label}</span>}
                  </p>
                  <p className={`text-sm font-medium ${area.is_serviceable ? "text-success" : "text-destructive"}`}>
                    {area.is_serviceable
                      ? `Deliver ${deliveryDays(area.days_min ?? settings.delivery_days_min, area.days_max ?? settings.delivery_days_max)}`
                      : "Do not deliver"}
                  </p>
                </div>
                <form action={deleteDeliveryArea}>
                  <input type="hidden" name="id" value={area.id} />
                  <ConfirmSubmit label="Remove rule" question={`Remove the rule for ${area.prefix}?`} confirmLabel="Yes, remove it" pendingLabel="Removing" />
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
