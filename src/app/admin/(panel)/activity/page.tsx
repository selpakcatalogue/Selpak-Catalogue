import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Activity log" };

const PAGE = 50;

const ACTION_LABEL: Record<string, string> = {
  created: "Added",
  updated: "Changed",
  deleted: "Deleted",
  requested_deletion: "Asked to delete",
  approved_deletion: "Approved deletion of",
  rejected_deletion: "Rejected deletion of",
  moved_to_bin: "Moved to Recycle Bin",
  restored: "Restored",
  deleted_forever: "Deleted for good",
  status_changed: "Changed status of",
  tracking_saved: "Saved courier for",
  role_changed: "Changed role of",
};

/** Admin: who did what in the admin panel, newest first. */
export default async function ActivityLog({ searchParams }: PageProps<"/admin/activity">) {
  const { supabase } = await requireStaffPage(true);
  const query = await searchParams;
  const page = Math.max(1, Math.floor(Number(Array.isArray(query.page) ? query.page[0] : query.page) || 1));
  const from = (page - 1) * PAGE;
  const { data: entries, count, error } = await supabase
    .from("audit_logs")
    .select("id, actor_email, action, entity_type, entity_id, summary, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Activity log</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every change made in the admin panel, with who made it and when.</p>
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load the log. Reload the page to try again.
        </p>
      ) : (entries ?? []).length === 0 ? (
        <p className="panel p-5 text-sm text-muted-foreground">Nothing recorded yet. Changes made in the admin panel appear here.</p>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="stack-table w-full text-sm md:min-w-[42rem]">
            <caption className="sr-only">Activity, newest first</caption>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="p-3 font-medium">When</th>
                <th scope="col" className="p-3 font-medium">Who</th>
                <th scope="col" className="p-3 font-medium">What</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(entries ?? []).map((entry) => (
                <tr key={entry.id}>
                  <td data-label="When" className="tabular whitespace-nowrap p-3 text-muted-foreground">{formatDateTime(entry.created_at)}</td>
                  <td data-label="Who" className="p-3">{entry.actor_email ?? "system"}</td>
                  <td data-label="What" className="p-3">
                    <span className="font-semibold">{ACTION_LABEL[entry.action] ?? entry.action}</span> {entry.entity_type}
                    {entry.entity_id ? ` #${entry.entity_id}` : ""}
                    {entry.summary && <span className="block text-xs text-muted-foreground">{entry.summary}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {page > 1 && <Link href={`/admin/activity?page=${page - 1}`} className="font-semibold text-primary hover:underline">Newer</Link>}
          <span className="tabular">
            Page {page} of {pages}
          </span>
          {page < pages && <Link href={`/admin/activity?page=${page + 1}`} className="font-semibold text-primary hover:underline">Older</Link>}
        </nav>
      )}
    </div>
  );
}
