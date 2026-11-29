import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AddressForm } from "@/components/account/address-form";
import { PasswordForm } from "@/components/account/password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { deleteAddress, makeDefaultAddress } from "@/lib/actions/account";
import { createClient, getUserId } from "@/lib/supabase/server";

async function AccountContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account");

  const supabase = await createClient();
  const [{ data: profile }, { data: addresses }, { data: role }] = await Promise.all([
    supabase.from("profiles").select("email, full_name, phone").eq("id", userId).maybeSingle(),
    supabase.from("addresses").select("id, full_name, phone, line1, line2, city, state, pincode, is_default").order("is_default", { ascending: false }).order("id"),
    supabase.rpc("my_role"),
  ]);

  return (
    <div className="space-y-12">
      {role && (
        <p className="rounded-lg bg-accent p-4 text-sm text-accent-foreground">
          You are signed in as store {role}.{" "}
          <Link href="/admin" className="font-semibold underline">
            Open the admin panel
          </Link>
        </p>
      )}

      <section aria-labelledby="profile-heading">
        <h1 id="profile-heading" className="mb-5 text-2xl font-bold sm:text-3xl">
          Your profile
        </h1>
        <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} email={profile?.email ?? ""} />
      </section>

      <section aria-labelledby="password-heading">
        <h2 id="password-heading" className="mb-5 text-2xl font-bold">
          Change password
        </h2>
        <PasswordForm />
      </section>

      <section aria-labelledby="addresses-heading">
        <h2 id="addresses-heading" className="mb-5 text-2xl font-bold">
          Delivery addresses
        </h2>
        {(addresses ?? []).length === 0 && <p className="mb-5 text-muted-foreground">No address saved yet. Add one below.</p>}
        <ul className="grid gap-4 md:grid-cols-2">
          {(addresses ?? []).map((address) => (
            <li key={address.id} className="rounded-lg border p-5">
              <p className="font-semibold">
                {address.full_name}
                {address.is_default && <span className="ml-2 rounded-sm bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Default</span>}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ""}
                <br />
                {address.city}, {address.state} {address.pincode}
                <br />
                Mobile: {address.phone}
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
                  <button type="submit" className="text-destructive hover:underline">
                    Delete<span className="sr-only"> address of {address.full_name}</span>
                  </button>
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

        <div className="mt-8 max-w-2xl panel p-6">
          <h3 className="mb-4 text-lg font-bold">Add a new address</h3>
          <AddressForm />
        </div>
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading your account" />}>
      <AccountContent />
    </Suspense>
  );
}
