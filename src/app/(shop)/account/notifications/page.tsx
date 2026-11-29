import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { markNotificationsRead } from "@/lib/actions/account";
import { formatDateTime } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

async function NotificationsContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account/notifications");
  const supabase = await createClient();
  const { data: notes } = await supabase
    .from("notifications")
    .select("id, title, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const unread = (notes ?? []).filter((n) => !n.read_at).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Notifications</h1>
        {unread > 0 && (
          <form action={markNotificationsRead}>
            <button type="submit" className="h-10 rounded-full border border-input bg-card px-4 text-sm font-semibold hover:bg-secondary">
              Mark all as read
            </button>
          </form>
        )}
      </div>

      {(notes ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <Bell className="mx-auto size-10 text-[var(--blue-500)]" strokeWidth={1.5} aria-hidden />
          <p className="mt-3 font-heading text-xl font-semibold">No notifications yet</p>
          <p className="mt-2 text-sm text-muted-foreground">When the store confirms, packs, ships or delivers your order, you will see it here.</p>
        </div>
      ) : (
        <ul className="panel divide-y overflow-hidden" aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}>
          {(notes ?? []).map((note) => (
            <li key={note.id} className={cn("flex items-start gap-3 p-4", !note.read_at && "bg-accent/60")}>
              <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", note.read_at ? "bg-transparent" : "bg-primary")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">
                  {!note.read_at && <span className="sr-only">Unread: </span>}
                  {note.title}
                </p>
                {note.body && <p className="mt-0.5 text-sm text-muted-foreground">{note.body}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(note.created_at)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {note.link && (
                  <Link href={note.link} className="text-sm font-semibold text-primary hover:underline">
                    View order
                  </Link>
                )}
                {!note.read_at && (
                  <form action={markNotificationsRead}>
                    <input type="hidden" name="id" value={note.id} />
                    <button type="submit" className="text-xs font-semibold text-muted-foreground hover:text-ink hover:underline">
                      Mark as read<span className="sr-only">: {note.title}</span>
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse panel" aria-busy="true" aria-label="Loading notifications" />}>
      <NotificationsContent />
    </Suspense>
  );
}
