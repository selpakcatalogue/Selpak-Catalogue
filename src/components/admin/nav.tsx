"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ChevronDown,
  PackageCheck,
  ClipboardCheck,
  ExternalLink,
  FolderTree,
  History,
  LayoutDashboard,
  LayoutList,
  Mail,
  MapPin,
  Menu,
  MessageSquareText,
  Receipt,
  Settings,
  TicketPercent,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const APPROVALS = "/admin/approvals";

const GROUPS = [
  {
    id: "overview",
    label: "Overview",
    items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false }],
  },
  {
    id: "sales",
    label: "Sales & customers",
    items: [
      { href: "/admin/orders", label: "Orders", icon: Receipt, adminOnly: false },
      { href: "/admin/customers", label: "Customers", icon: Users, adminOnly: false },
      { href: "/admin/messages", label: "Messages", icon: Mail, adminOnly: false },
      { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText, adminOnly: false },
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, adminOnly: true },
    ],
  },
  {
    id: "catalog",
    label: "Product catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Boxes, adminOnly: false },
      { href: "/admin/inventory", label: "Inventory", icon: PackageCheck, adminOnly: false },
      { href: "/admin/categories", label: "Categories", icon: FolderTree, adminOnly: false },
      { href: "/admin/collections", label: "Home page shelves", icon: LayoutList, adminOnly: false },
    ],
  },
  {
    id: "management",
    label: "Store management",
    items: [
      { href: APPROVALS, label: "Deletion requests", icon: ClipboardCheck, adminOnly: true },
      { href: "/admin/recycle-bin", label: "Recycle bin", icon: Trash2, adminOnly: true },
      { href: "/admin/activity", label: "Activity log", icon: History, adminOnly: true },
      { href: "/admin/delivery", label: "Delivery areas", icon: MapPin, adminOnly: true },
      { href: "/admin/settings", label: "Store settings", icon: Settings, adminOnly: true },
    ],
  },
];

const count = "tabular rounded-full bg-destructive px-2 text-xs font-bold text-white";

/**
 * The admin menu, in four groups that open and close. The pages and who may see them are
 * the same as before.
 * On computers it is a sidebar. On phones and tablets it is a glass bar that stays at the top
 * and names the page you are on; its Menu button opens the menu as a glass sheet on the right,
 * about two thirds of the screen wide and only as tall as its contents.
 */
export function AdminNav({ isAdmin, pendingApprovals = 0, storeUrl }: { isAdmin: boolean; pendingApprovals?: number; storeUrl: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => isAdmin || !item.adminOnly),
  })).filter((group) => group.items.length > 0);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const activeGroup = groups.find((group) => group.items.some((item) => isActive(item.href)));
  const current = activeGroup?.items.find((item) => isActive(item.href));
  const CurrentIcon = current?.icon ?? LayoutDashboard;

  const [expanded, setExpanded] = useState<string[]>(() => [activeGroup?.id ?? "overview"]);

  // After moving to another page: close the phone menu and keep that page's group open.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
    if (activeGroup && !expanded.includes(activeGroup.id)) setExpanded([...expanded, activeGroup.id]);
  }

  // While the phone menu is open, Escape or a tap anywhere outside closes it.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const toggleGroup = (id: string) => {
    setExpanded((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  };

  return (
    <nav ref={wrapper} aria-label="Admin" className="relative lg:max-h-[calc(100dvh-8.5rem)] lg:overflow-y-auto lg:rounded-lg lg:border lg:bg-card lg:p-2">
      <div className="mb-2 hidden items-center justify-between px-2 py-2 lg:flex">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Workspace</span>
        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-foreground">MENU</span>
      </div>

      {/* Phones and tablets: the bar that stays at the top. */}
      <button
        ref={menuButton}
        type="button"
        aria-expanded={open}
        aria-controls="admin-menu"
        onClick={() => setOpen((value) => !value)}
        className="glass-float relative z-20 flex h-12 w-full items-center justify-between gap-3 rounded-xl pl-3.5 pr-1.5 text-sm font-semibold lg:hidden"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <CurrentIcon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="truncate">
            <span className="sr-only">Menu, now on </span>
            {current?.label ?? "Admin"}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {!open && pendingApprovals > 0 && isAdmin && (
            <span className={count} aria-label={`${pendingApprovals} deletion requests waiting`}>
              {pendingApprovals}
            </span>
          )}
          <span className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-primary-foreground">
            {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
            {open ? "Close" : "Menu"}
          </span>
        </span>
      </button>

      {/* Dims the page behind the open menu; a tap on it closes the menu. */}
      {open && <div aria-hidden onClick={() => setOpen(false)} className="fixed inset-0 z-10 bg-navy/25 lg:hidden" />}

      <div id="admin-menu" className={cn("admin-menu-sheet space-y-1 lg:space-y-2", open ? "block" : "hidden lg:block")}>
        {groups.map((group) => {
          const isOpen = expanded.includes(group.id);
          const groupActive = group.id === activeGroup?.id;
          // A closed group still says that deletion requests are waiting inside it.
          const waiting = !isOpen && pendingApprovals > 0 && group.items.some((item) => item.href === APPROVALS) ? pendingApprovals : 0;
          return (
            <section key={group.id} className="min-w-0">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(group.id)}
                className={cn(
                  "flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs font-bold uppercase tracking-wide transition-colors",
                  groupActive ? "text-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <span className="min-w-0 flex-1">{group.label}</span>
                {waiting > 0 && (
                  <span className={count} aria-label={`${waiting} deletion requests waiting`}>
                    {waiting}
                  </span>
                )}
                <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>

              {isOpen && (
                <ul className="mt-1 space-y-0.5">
                  {group.items.map(({ href, label, icon: Icon }) => {
                    const active = isActive(href);
                    const badge = href === APPROVALS && pendingApprovals > 0 ? pendingApprovals : 0;
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium hover:no-underline lg:min-h-10",
                            active ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60",
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden />
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                          {badge > 0 && (
                            <span className={cn(count, "ml-auto")} aria-label={`${badge} waiting`}>
                              {badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}

        {/* On small phones the header has no room for this link, so it lives here. */}
        <div className="border-t border-[var(--glass-line)] pt-1 sm:hidden">
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener"
            className="flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-sidebar-accent/60 hover:no-underline"
          >
            <ExternalLink className="size-4 shrink-0" aria-hidden />
            View store
          </a>
        </div>
      </div>
    </nav>
  );
}
