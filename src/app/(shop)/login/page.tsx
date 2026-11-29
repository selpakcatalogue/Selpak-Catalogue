import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { getSignInMethods } from "@/lib/auth-settings";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage() {
  const methods = await getSignInMethods();
  return (
    <div className="shell max-w-md py-12">
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Track your orders and check out faster.</p>
      {methods.google && <GoogleButton />}
      <AuthForm mode="login" />
    </div>
  );
}
