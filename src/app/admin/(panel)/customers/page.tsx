import type { Metadata } from "next";
import { RoleForm } from "@/components/admin/role-form";
import { requireStaffPage } from "@/lib/admin";
import { formatDate, formatNumber, formatPhone, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Customers" };

export default async function AdminCustomers() {
  const { supabase, role, userId } = await requireStaffPage();

  const [{ data: profiles, error }, { data: orders }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, phone, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("orders").select("user_id, total, status").is("deleted_at", null).limit(2000),
    supabase.from("user_roles").select("user_id, role"),
  ]);

  const totals = new Map<string, { count: number; spent: number }>();
  for (const order of orders ?? []) {
    const entry = totals.get(order.user_id) ?? { count: 0, spent: 0 };
    entry.count += 1;
    if (order.status !== "cancelled") entry.spent += Number(order.total);
    totals.set(order.user_id, entry);
  }
  const roleOf = new Map((roles ?? []).map((row) => [row.user_id, row.role]));
  const isAdmin = role === "admin";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Everyone with an account. {isAdmin ? "As admin you can make someone staff (products and orders) or admin (everything, including settings)." : "Only an admin can change roles."}
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load customers. Reload the page to try again.
        </p>
      ) : (profiles ?? []).length === 0 ? (
        <p className="panel p-5 text-sm text-muted-foreground">No accounts yet.</p>
      ) : (
        <div className="overflow-x-auto panel">
          <table className="stack-table w-full text-sm md:min-w-[44rem]">
            <caption className="sr-only">Customers, newest first</caption>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="p-3 font-medium">Name</th>
                <th scope="col" className="p-3 font-medium">Contact</th>
                <th scope="col" className="p-3 font-medium">Joined</th>
                <th scope="col" className="p-3 font-medium">Orders</th>
                <th scope="col" className="p-3 font-medium">Spent</th>
                <th scope="col" className="p-3 font-medium">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(profiles ?? []).map((profile) => {
                const stats = totals.get(profile.id) ?? { count: 0, spent: 0 };
                const current = roleOf.get(profile.id) ?? "customer";
                return (
                  <tr key={profile.id}>
                    <td data-label="Name" className="p-3 font-semibold">{profile.full_name ?? "No name saved"}</td>
                    <td data-label="Contact" className="p-3">
                      {profile.email}
                      {profile.phone && <span className="block text-xs text-muted-foreground">{formatPhone(profile.phone)}</span>}
                    </td>
                    <td data-label="Joined" className="tabular p-3">{formatDate(profile.created_at)}</td>
                    <td data-label="Orders" className="tabular p-3">{formatNumber(stats.count)}</td>
                    <td data-label="Spent" className="tabular p-3">{formatPrice(stats.spent)}</td>
                    <td data-label="Role" className="p-3">
                      {isAdmin && profile.id !== userId ? (
                        <RoleForm userId={profile.id} name={profile.full_name ?? profile.email ?? "this person"} role={current} />
                      ) : (
                        <span className="capitalize">{current}{profile.id === userId ? " (you)" : ""}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
