import type { Metadata } from "next";
import Link from "next/link";
import { decideDeletion } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Deletion requests" };

const STATUS_TONE = { pending: "bg-warning-soft text-warning", approved: "bg-success-soft text-success", rejected: "bg-secondary text-muted-foreground" } as const;

/** Admin: requests from staff to delete products or categories. Approve sends the item to the Recycle Bin. */
export default async function Approvals() {
  const { supabase } = await requireStaffPage(true);
  const [{ data: requests, error }, { data: people }] = await Promise.all([
    supabase
      .from("deletion_requests")
      .select("id, entity_type, entity_id, entity_name, reason, status, requested_by, requested_at, decided_by, decided_at, decision_note")
      .order("status", { ascending: true }) // pending first
      .order("requested_at", { ascending: false })
      .limit(100),
    supabase.from("profiles").select("id, email, full_name"),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "someone"]));
  const pending = (requests ?? []).filter((r) => r.status === "pending");
  const decided = (requests ?? []).filter((r) => r.status !== "pending");

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Deletion requests</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Staff cannot delete on their own. Approving moves the item to the{" "}
          <Link href="/admin/recycle-bin" className="font-semibold text-primary hover:underline">
            Recycle Bin
          </Link>
          ; rejecting shows it in the store again.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load requests. Reload the page to try again.
        </p>
      )}

      <section aria-labelledby="waiting">
        <h2 id="waiting" className="mb-3 text-lg font-bold">
          Waiting for you ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="panel p-5 text-sm text-muted-foreground">Nothing is waiting. Requests from staff appear here.</p>
        ) : (
          <ul className="space-y-3">
            {pending.map((request) => (
              <li key={request.id} className="panel p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">
                      <span className="mr-2 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold capitalize text-blue-700">{request.entity_type}</span>
                      {request.entity_type === "product" ? (
                        <Link href={`/admin/products/${request.entity_id}`} className="hover:underline">
                          {request.entity_name}
                        </Link>
                      ) : (
                        request.entity_name
                      )}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Asked by {request.requested_by ? who.get(request.requested_by) : "a removed account"}, {formatDateTime(request.requested_at)}
                    </p>
                    {request.reason && <p className="mt-2 text-sm">Reason: {request.reason}</p>}
                  </div>
                </div>
                <form action={decideDeletion} className="mt-4 flex flex-wrap items-end gap-3">
                  <input type="hidden" name="request_id" value={request.id} />
                  <div className="min-w-56 flex-1">
                    <label htmlFor={`note-${request.id}`} className="mb-1 block text-sm font-semibold">
                      Note <span className="font-normal text-muted-foreground">(optional)</span>
                    </label>
                    <input id={`note-${request.id}`} name="note" maxLength={500} className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
                  </div>
                  <button type="submit" name="decision" value="approve" className="h-10 rounded-full bg-destructive px-5 text-sm font-semibold text-white hover:opacity-90">
                    Approve<span className="sr-only">: delete {request.entity_name}</span>
                  </button>
                  <button type="submit" name="decision" value="reject" className="h-10 rounded-full border border-input bg-card px-5 text-sm font-semibold hover:bg-secondary">
                    Reject<span className="sr-only">: keep {request.entity_name}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="history">
        <h2 id="history" className="mb-3 text-lg font-bold">
          History
        </h2>
        {decided.length === 0 ? (
          <p className="panel p-5 text-sm text-muted-foreground">No decisions yet.</p>
        ) : (
          <div className="panel overflow-x-auto">
            <table className="stack-table w-full text-sm md:min-w-[40rem]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="p-3 font-medium">Item</th>
                  <th scope="col" className="p-3 font-medium">Asked by</th>
                  <th scope="col" className="p-3 font-medium">Decision</th>
                  <th scope="col" className="p-3 font-medium">Decided by</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {decided.map((request) => (
                  <tr key={request.id}>
                    <td data-label="Item" className="p-3">
                      <span className="block font-semibold">{request.entity_name}</span>
                      <span className="text-xs capitalize text-muted-foreground">{request.entity_type}</span>
                    </td>
                    <td data-label="Asked by" className="p-3">
                      {request.requested_by ? who.get(request.requested_by) : "removed account"}
                      <span className="block text-xs text-muted-foreground">{formatDateTime(request.requested_at)}</span>
                    </td>
                    <td data-label="Decision" className="p-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_TONE[request.status]}`}>{request.status}</span>
                      {request.decision_note && <span className="mt-1 block text-xs text-muted-foreground">{request.decision_note}</span>}
                    </td>
                    <td data-label="Decided by" className="p-3">
                      {request.decided_by ? who.get(request.decided_by) : "—"}
                      {request.decided_at && <span className="block text-xs text-muted-foreground">{formatDateTime(request.decided_at)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
