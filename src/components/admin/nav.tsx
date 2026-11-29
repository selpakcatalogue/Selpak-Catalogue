"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, ClipboardCheck, TicketPercent, FolderTree, History, LayoutDashboard, LayoutList, Mail, Receipt, Settings, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { href: "/admin/orders", label: "Orders", icon: Receipt, adminOnly: false },
  { href: "/admin/products", label: "Products", icon: Boxes, adminOnly: false },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, adminOnly: false },
  { href: "/admin/collections", label: "Home page shelves", icon: LayoutList, adminOnly: false },
  { href: "/admin/customers", label: "Customers", icon: Users, adminOnly: false },
  { href: "/admin/messages", label: "Messages", icon: Mail, adminOnly: false },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, adminOnly: true },
  { href: "/admin/approvals", label: "Deletion requests", icon: ClipboardCheck, adminOnly: true },
  { href: "/admin/recycle-bin", label: "Recycle bin", icon: Trash2, adminOnly: true },
  { href: "/admin/activity", label: "Activity log", icon: History, adminOnly: true },
  { href: "/admin/settings", label: "Store settings", icon: Settings, adminOnly: true },
];

export function AdminNav({ isAdmin, pendingApprovals = 0 }: { isAdmin: boolean; pendingApprovals?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.filter((item) => isAdmin || !item.adminOnly).map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const badge = href === "/admin/approvals" && pendingApprovals > 0 ? pendingApprovals : 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-medium hover:no-underline",
              active ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {label}
            {badge > 0 && (
              <span className="tabular ml-auto rounded-full bg-destructive px-2 text-xs font-bold text-white" aria-label={`${badge} waiting`}>
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
