import Link from "next/link";
import { Heart, Package, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Two-panel sign-in screen like shopping apps: a blue side with the benefits, the form on the right. */
export function AuthShell({ mode, children }: { mode: "login" | "register"; children: React.ReactNode }) {
  const tab = "flex-1 rounded-full py-2 text-center text-sm font-semibold hover:no-underline";
  return (
    <div className="shell py-8 md:py-12">
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-2xl border bg-card md:grid-cols-[2fr_3fr]">
        <div className="hero-bg hidden flex-col justify-between p-8 md:flex">
          <div>
            <p className="text-3xl font-bold !text-white">{mode === "login" ? "Welcome back" : "Looks like you're new here!"}</p>
            <p className="mt-3 text-[#D6E6FF]">
              {mode === "login" ? "Sign in for access to your orders, wishlist and saved addresses." : "Create an account to order, track deliveries and save products for later."}
            </p>
          </div>
          <ul className="space-y-3 text-sm text-[#D6E6FF]">
            <li className="flex items-center gap-3">
              <Package className="size-5 text-tag" aria-hidden /> Track every order
            </li>
            <li className="flex items-center gap-3">
              <Heart className="size-5 text-tag" aria-hidden /> Keep a wishlist on every device
            </li>
            <li className="flex items-center gap-3">
              <Truck className="size-5 text-tag" aria-hidden /> Faster checkout with saved addresses
            </li>
          </ul>
        </div>
        <div className="p-6 sm:p-8">
          <nav aria-label="Sign in or create account" className="mb-6 flex rounded-full bg-secondary p-1">
            <Link href="/login" aria-current={mode === "login" ? "page" : undefined} className={cn(tab, mode === "login" ? "bg-card text-ink shadow-sm" : "text-muted-foreground")}>
              Sign in
            </Link>
            <Link href="/register" aria-current={mode === "register" ? "page" : undefined} className={cn(tab, mode === "register" ? "bg-card text-ink shadow-sm" : "text-muted-foreground")}>
              Create account
            </Link>
          </nav>
          <h1 className="mb-5 text-2xl font-bold">{mode === "login" ? "Sign in" : "Create your account"}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
