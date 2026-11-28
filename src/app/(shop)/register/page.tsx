import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function RegisterPage() {
  return (
    <div className="shell max-w-md py-12">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Save addresses, keep a wishlist and see every order in one place.</p>
      <AuthForm mode="register" />
    </div>
  );
}
