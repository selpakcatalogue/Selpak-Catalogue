import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account/account-menu";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

async function Menu() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account");
  const supabase = await createClient();
  const [{ data: profile }, { count: unread }] = await Promise.all([
    supabase.from("profiles").select("email, full_name").eq("id", userId).maybeSingle(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  return <AccountMenu name={profile?.full_name ?? ""} email={profile?.email ?? ""} unread={unread ?? 0} />;
}

/** Account area: a menu on the left (on phones, the account home shows it as a list instead). */
export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="shell grid items-start gap-6 py-8 md:grid-cols-[260px_1fr]">
      <Suspense fallback={<div className="panel h-20 animate-pulse" aria-busy="true" aria-label="Loading" />}>
        <Menu />
      </Suspense>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
