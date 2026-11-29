"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, ChevronDown, PackageCheck, ClipboardCheck, FolderTree, History, LayoutDashboard, LayoutList, Mail, Menu, Receipt, Settings, TicketPercent, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { href: "/admin/orders", label: "Orders", icon: Receipt, adminOnly: false },
  { href: "/admin/products", label: "Products", icon: Boxes, adminOnly: false },
  { href: "/admin/inventory", label: "Inventory", icon: PackageCheck, adminOnly: false },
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

/**
 * The admin menu. On computers it is a sidebar. On phones and tablets it folds into one
 * "Menu" button that names the page you are on, so it never makes the page wider than the screen.
 */
export function AdminNav({ isAdmin, pendingApprovals = 0 }: { isAdmin: boolean; pendingApprovals?: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Fold the menu again after moving to another page.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }

  const items = ITEMS.filter((item) => isAdmin || !item.adminOnly);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const current = items.find((item) => isActive(item.href));
  const CurrentIcon = current?.icon ?? Menu;

  return (
    <nav aria-label="Admin">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="admin-menu"
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 w-full items-center justify-between gap-3 rounded-md border bg-card px-3 text-sm font-semibold lg:hidden"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <CurrentIcon className="size-4 shrink-0" aria-hidden />
          <span className="truncate">
            <span className="sr-only">Menu, now on </span>
            {current?.label ?? "Menu"}
          </span>
          {!open && pendingApprovals > 0 && (
            <span className="tabular rounded-full bg-destructive px-2 text-xs font-bold text-white" aria-label={`${pendingApprovals} deletion requests waiting`}>
              {pendingApprovals}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1 text-muted-foreground">
          Menu
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </span>
      </button>

      <ul id="admin-menu" className={cn("mt-2 gap-1 sm:grid-cols-2 lg:mt-0 lg:grid lg:grid-cols-1", open ? "grid" : "hidden")}>
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          const badge = href === "/admin/approvals" && pendingApprovals > 0 ? pendingApprovals : 0;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium hover:no-underline",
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
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
