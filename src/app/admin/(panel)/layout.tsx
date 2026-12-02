import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { AdminSignOut } from "@/components/admin/sign-out";
import { requireStaffPage } from "@/lib/admin";
import { ADMIN_BRAND } from "@/lib/brand";
import { SITE_URL } from "@/lib/env";

/** Checks the role before anything in the admin panel is shown. */
async function Guarded({ children }: { children: React.ReactNode }) {
  const { role, supabase, email } = await requireStaffPage();
  const { count } =
    role === "admin" ? await supabase.from("deletion_requests").select("id", { count: "exact", head: true }).eq("status", "pending") : { count: 0 };
  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 sm:py-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-6">
      {/* Stays in view while the page scrolls: under the header on phones, beside the page on computers. */}
      <aside className="sticky top-16 z-20 min-w-0 self-start lg:top-20">
        <p className="mb-3 hidden truncate px-3 text-xs text-muted-foreground lg:block">
          {email}
          <span className="ml-1 rounded-full bg-accent px-2 py-0.5 font-semibold capitalize text-accent-foreground">{role}</span>
        </p>
        <AdminNav isAdmin={role === "admin"} pendingApprovals={count ?? 0} storeUrl={SITE_URL} />
      </aside>
      {/* Long email addresses and codes wrap instead of pushing the page wider than a phone screen. */}
      <main id="main" className="min-w-0 [overflow-wrap:anywhere]">
        {children}
      </main>
    </div>
  );
}

/** The admin panel's own frame: its own header and sidebar, nothing from the shop. */
export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-navy text-white">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4">
          <Link href="/admin/dashboard" className="flex min-w-0 items-center gap-2.5 font-heading text-lg font-bold text-white hover:no-underline">
            <Image src="/logo.png" alt="" width={250} height={208} loading="eager" className="h-9 w-auto shrink-0" />
            <span className="truncate">{ADMIN_BRAND}</span>
            <span className="font-sans text-sm font-medium text-[#B9C6E4]">Admin</span>
          </Link>
          <div className="flex shrink-0 items-center gap-3 text-sm font-semibold sm:gap-4">
            {/* On small phones this link is inside the menu instead. */}
            <a href={SITE_URL} target="_blank" rel="noopener" className="hidden text-[#C9D6F2] hover:text-white sm:inline">
              View store
            </a>
            <AdminSignOut />
          </div>
        </div>
      </header>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-7xl px-4 py-6">
            <div className="panel h-96 animate-pulse" aria-busy="true" aria-label="Loading the admin panel" />
          </div>
        }
      >
        <Guarded>{children}</Guarded>
      </Suspense>
    </>
  );
}
