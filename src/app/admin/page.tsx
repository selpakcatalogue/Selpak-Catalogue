import { redirect } from "next/navigation";

/** /admin opens the dashboard. */
export default function AdminIndex() {
  redirect("/admin/dashboard");
}
