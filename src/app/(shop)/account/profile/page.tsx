import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PasswordForm } from "@/components/account/password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile and password", robots: { index: false } };

async function ProfileContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account/profile");
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("email, full_name, phone").eq("id", userId).maybeSingle();
  return (
    <div className="space-y-6">
      <section aria-labelledby="profile-heading" className="panel p-5 sm:p-6">
        <h1 id="profile-heading" className="mb-5 text-2xl font-bold">
          Your profile
        </h1>
        <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} email={profile?.email ?? ""} />
      </section>
      <section aria-labelledby="password-heading" className="panel p-5 sm:p-6">
        <h2 id="password-heading" className="mb-5 text-xl font-bold">
          Change password
        </h2>
        <PasswordForm />
      </section>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading" />}>
      <ProfileContent />
    </Suspense>
  );
}
