import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

/** Everything under /admin: the sign-in page and the panel. Nothing from the shop's layout is used here. */
export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return <div className="flex min-h-full flex-1 flex-col bg-sidebar">{children}</div>;
}
