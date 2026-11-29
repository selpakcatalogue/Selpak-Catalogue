import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { getSignInMethods } from "@/lib/auth-settings";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage() {
  const methods = await getSignInMethods();
  return (
    <AuthShell mode="login">
      {methods.google && <GoogleButton />}
      <AuthForm mode="login" />
    </AuthShell>
  );
}
