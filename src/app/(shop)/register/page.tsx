import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { getSignInMethods } from "@/lib/auth-settings";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default async function RegisterPage() {
  const methods = await getSignInMethods();
  return (
    <div className="shell max-w-md py-12">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Save addresses, keep a wishlist and see every order in one place.</p>
      {methods.google && <GoogleButton />}
      <AuthForm mode="register" />
    </div>
  );
}
