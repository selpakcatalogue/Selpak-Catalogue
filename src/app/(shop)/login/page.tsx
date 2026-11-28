import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="shell max-w-md py-12">
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Track your orders and check out faster.</p>
      <AuthForm mode="login" />
    </div>
  );
}
