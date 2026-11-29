import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { getSignInMethods } from "@/lib/auth-settings";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default async function RegisterPage() {
  const methods = await getSignInMethods();
  return (
    <AuthShell mode="register">
      {methods.google && <GoogleButton />}
      <AuthForm mode="register" />
    </AuthShell>
  );
}
