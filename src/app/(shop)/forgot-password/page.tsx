import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="shell py-8 md:py-12">
      <div className="mx-auto max-w-md panel p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Forgot your password?</h1>
        <p className="mb-6 mt-2 text-sm text-muted-foreground">Enter the email you shop with and we will send you a link to choose a new password.</p>
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
