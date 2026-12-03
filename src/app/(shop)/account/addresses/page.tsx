import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AddressForm } from "@/components/account/address-form";
import { ConfirmSubmit } from "@/components/admin/ui";
import { deleteAddress, makeDefaultAddress } from "@/lib/actions/account";
import { formatPhone } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Saved addresses", robots: { index: false } };

async function AddressesContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account/addresses");
  const supabase = await createClient();
  const { data: addresses } = await supabase
    .from("addresses")
    .select("id, full_name, phone, line1, line2, city, state, pincode, is_default")
    .order("is_default", { ascending: false })
    .order("id");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Saved addresses</h1>
      {(addresses ?? []).length === 0 && <p className="text-muted-foreground">No address saved yet. Add one below.</p>}
      <ul className="grid gap-4 lg:grid-cols-2">
        {(addresses ?? []).map((address) => (
          <li key={address.id} className="panel p-5">
            <p className="font-semibold text-ink">
              {address.full_name}
              {address.is_default && <span className="ml-2 rounded-sm bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Default</span>}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}
              <br />
              {address.city}, {address.state} {address.pincode}
              <br />
              Mobile: {formatPhone(address.phone)}
            </p>
            <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold">
              {!address.is_default && (
                <form action={makeDefaultAddress}>
                  <input type="hidden" name="id" value={address.id} />
                  <button type="submit" className="text-primary hover:underline">
                    Make default
                  </button>
                </form>
              )}
              <form action={deleteAddress}>
                <input type="hidden" name="id" value={address.id} />
                <ConfirmSubmit label="Delete" question="Delete this address?" confirmLabel="Yes, delete" />
              </form>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-primary">Edit this address</summary>
              <div className="mt-4">
                <AddressForm address={address} />
              </div>
            </details>
          </li>
        ))}
      </ul>
      <div className="panel max-w-2xl p-6">
        <h2 className="mb-4 text-lg font-bold">Add a new address</h2>
        <AddressForm />
      </div>
    </div>
  );
}

export default function AddressesPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading" />}>
      <AddressesContent />
    </Suspense>
  );
}
