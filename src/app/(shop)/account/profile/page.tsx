import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PasswordForm } from "@/components/account/password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { isRecentRecovery } from "@/lib/actions/account";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile and password", robots: { index: false } };

async function ProfileContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account/profile");
  const supabase = await createClient();
  const [{ data: profile }, recovery, query] = await Promise.all([
    supabase.from("profiles").select("email, full_name, phone").eq("id", userId).maybeSingle(),
    isRecentRecovery(),
    searchParams,
  ]);
  return (
    <div className="space-y-6">
      <section aria-labelledby="profile-heading" className="panel p-5 sm:p-6">
        <h1 id="profile-heading" className="mb-5 text-2xl font-bold">
          Your profile
        </h1>
        <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} email={profile?.email ?? ""} />
      </section>
      <section id="password" aria-labelledby="password-heading" className="panel p-5 sm:p-6">
        <h2 id="password-heading" className="mb-5 text-xl font-bold">
          {recovery ? "Choose a new password" : "Change password"}
        </h2>
        {recovery && query.reset === "1" && (
          <p role="status" className="mb-5 rounded-md bg-accent p-3 text-sm text-accent-foreground">
            You opened the link from your email. Type a new password below; you do not need the old one.
          </p>
        )}
        <PasswordForm recovery={recovery} />
      </section>
    </div>
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/account/profile">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading" />}>
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
