import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { requireStaffPage } from "@/lib/admin";
import { getSettings } from "@/lib/catalog";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

/** Checks the role before anything in the admin panel is shown. */
async function Guarded({ children }: { children: React.ReactNode }) {
  const { role } = await requireStaffPage();
  return (
    <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[14rem_1fr]">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <AdminNav isAdmin={role === "admin"} />
      </aside>
      <main id="main" className="min-w-0">
        {children}
      </main>
    </div>
  );
}

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const settings = await getSettings();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-sidebar">
      <header className="glass sticky top-0 z-30">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-4">
          <Link href="/admin" className="flex items-center gap-2.5 font-heading text-lg font-bold text-rail">
            <Image src="/logo.png" alt="" width={250} height={208} className="h-9 w-auto" />
            {settings.store_name} <span className="font-sans text-sm font-medium text-muted-foreground">admin</span>
          </Link>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/" className="text-primary hover:underline">
              View store
            </Link>
            <Link href="/account" className="hover:underline">
              My account
            </Link>
          </div>
        </div>
      </header>
      <Suspense fallback={<div className="mx-auto w-full max-w-7xl px-4 py-6"><div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading the admin panel" /></div>}>
        <Guarded>{children}</Guarded>
      </Suspense>
    </div>
  );
}
