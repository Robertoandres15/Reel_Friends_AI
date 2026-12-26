"use client";

import type React from "react";
import { Capacitor } from "@capacitor/core";
import { AuthError, AuthPage, authActions, authForm } from "@/components/auth/auth-page";
import { Button } from "@/components/castd/button";
import { Field } from "@/components/castd/field";
import { useOnline } from "@/components/castd/states";
import { API_BASE_URL } from "@/lib/capacitor";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const online = useOnline();

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      // The link is opened from an email, so in the native app it must point to
      // the public site: window.location is capacitor://localhost there.
      const siteUrl = Capacitor.isNativePlatform()
        ? API_BASE_URL
        : window.location.origin;
      const redirectUrl =
        process.env.NEXT_PUBLIC_RESET_PASSWORD_URL ||
        `${siteUrl}/auth/reset-password`;

      // Same normalization as login and signup
      const normalizedEmail = email.trim().toLowerCase();

      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        {
          redirectTo: redirectUrl,
        },
      );

      if (error) throw error;
      setSuccess(true);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <AuthPage title="Check your email" intro="We sent you a link to set a new password. It works for 1 hour.">
        <div className={authActions}>
          <Button asChild>
            <Link href="/auth/login">Back to sign in</Link>
          </Button>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Forgot your password?" intro="Enter your email and we’ll send you a link to set a new one.">
      <form onSubmit={handleResetPassword} className={authForm}>
        <Field label="Email" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <AuthError>{error}</AuthError>
        <div className={authActions}>
          <Button look="lamp" type="submit" className="h-[66px] text-[23px]" disabled={isLoading || !online}>
            {isLoading ? "Sending" : "Send the link"}
          </Button>
          <Button asChild look="plain" size="sm">
            <Link href="/auth/login">Back to sign in</Link>
          </Button>
        </div>
      </form>
    </AuthPage>
  );
}
