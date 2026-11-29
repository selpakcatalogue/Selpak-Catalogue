import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/login-form";
import { getStaff } from "@/lib/admin";
import { getSettings } from "@/lib/catalog";
import { SITE_URL } from "@/lib/env";

export const metadata: Metadata = { title: "Admin sign in" };

function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin/dashboard";
}

/** Staff who are already signed in go straight to the panel. */
async function LoginContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const next = safeNext(query.next);
  const staff = await getStaff();
  if (staff.userId && staff.role) redirect(next);
  return <AdminLoginForm next={next} denied={query.denied === "1" || Boolean(staff.userId && !staff.role)} signedInEmail={staff.userId ? staff.email : null} />;
}

/** The admin panel's own sign-in page. Customers sign in at /login. */
export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const settings = await getSettings();
  return (
    <main id="main" className="hero-bg flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-card p-6 text-foreground shadow-card sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/logo.png" alt="" width={250} height={208} className="h-12 w-auto" />
          <div>
            <h1 className="text-2xl font-bold">Admin sign in</h1>
            <p className="text-sm text-muted-foreground">{settings.store_name} store management</p>
          </div>
        </div>
        <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-secondary" aria-busy="true" aria-label="Loading" />}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Shopping instead?{" "}
          <a href={`${SITE_URL}/login`} className="font-semibold text-primary hover:underline">
            Customer sign in
          </a>
        </p>
      </div>
    </main>
  );
}
