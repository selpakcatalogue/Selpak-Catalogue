"use client";

import { useMemo, useState } from "react";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Signs out of the admin panel and goes back to the admin sign-in page. */
export function AdminSignOut() {
  const supabase = useMemo(() => createClient(), []);
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await supabase.auth.signOut();
        // Full page load on purpose, so nothing from the session stays in memory.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/admin/login");
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5 text-[#C9D6F2] hover:bg-white/10 hover:text-white disabled:opacity-60"
    >
      <LogOut className="size-4" aria-hidden />
      {/* On the narrowest phones only the icon shows; the name stays for screen readers. */}
      <span className="max-[359px]:sr-only">Sign out</span>
    </button>
  );
}
