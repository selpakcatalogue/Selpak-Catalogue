import type { Metadata } from "next";
import { ConfirmSubmit } from "@/components/admin/ui";
import { deleteMessage, setMessageRead } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, formatPhone } from "@/lib/format";

export const metadata: Metadata = { title: "Messages" };

export default async function AdminMessages() {
  const { supabase } = await requireStaffPage();
  const { data: messages, error } = await supabase
    .from("contact_messages")
    .select("id, name, phone, topic, message, is_read, created_at")
    .order("is_read")
    .order("created_at", { ascending: false })
    .limit(200);

  const unread = (messages ?? []).filter((m) => !m.is_read).length;

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Messages</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sent from the Contact page. {unread === 0 ? "Nothing is waiting for a reply." : `${unread} waiting for a reply.`}
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load messages. Reload the page to try again.
        </p>
      ) : (messages ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">No messages yet</p>
          <p className="mt-2 text-sm text-muted-foreground">When a customer writes from the Contact page, the message appears here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {(messages ?? []).map((message) => (
            <li key={message.id} className={`panel p-5 ${message.is_read ? "opacity-75" : "border-l-4 border-l-primary"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">
                    {message.name}
                    <span className="ml-2 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-blue-700">{message.topic}</span>
                  </p>
                  <p className="text-sm">
                    <a href={`tel:${message.phone}`} className="font-semibold text-primary hover:underline">
                      {formatPhone(message.phone)}
                    </a>
                    <span className="tabular text-muted-foreground">, {formatDateTime(message.created_at)}</span>
                  </p>
                </div>
                <form action={setMessageRead}>
                  <input type="hidden" name="id" value={message.id} />
                  <input type="hidden" name="read" value={message.is_read ? "false" : "true"} />
                  <button type="submit" className="h-9 rounded-full border border-input bg-card px-4 text-xs font-semibold hover:bg-secondary">
                    {message.is_read ? "Mark as not done" : "Mark as done"}
                    <span className="sr-only">: message from {message.name}</span>
                  </button>
                </form>
              </div>
              <p className="mt-3 whitespace-pre-line">{message.message}</p>
              <form action={deleteMessage} className="mt-3">
                <input type="hidden" name="id" value={message.id} />
                <ConfirmSubmit label="Delete message" question="Delete this message?" confirmLabel="Yes, delete it" />
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
