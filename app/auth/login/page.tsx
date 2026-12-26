"use client";

import type React from "react";
import { AuthError, AuthPage, authActions, authForm } from "@/components/auth/auth-page";
import { Button, textLink } from "@/components/castd/button";
import { Field } from "@/components/castd/field";
import { useOnline } from "@/components/castd/states";
import { createClient, clearSupabaseSession } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const online = useOnline();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      clearSupabaseSession();

      await new Promise((resolve) => setTimeout(resolve, 100));

      const supabase = createClient();

      // Supabase stores emails lowercased; normalize so the session check
      // below can't fail on typed capitalization or a pasted trailing space
      const normalizedEmail = email.trim().toLowerCase();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo:
            process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ||
            `${window.location.origin}/feed`,
        },
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Login failed - no user data returned");
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session || session.user.email?.toLowerCase() !== normalizedEmail) {
        throw new Error("Session verification failed. Please try again.");
      }

      localStorage.setItem("reel-friends-current-user-email", normalizedEmail);

      router.push("/feed");
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPage title="Welcome back">
      <form onSubmit={handleLogin} className={authForm}>
        <Field label="Email" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Link href="/auth/forgot-password" className={`${textLink} flex min-h-[44px] items-center self-start text-[17px]`}>
          Forgot your password?
        </Link>
        <AuthError>{error}</AuthError>
        <div className={authActions}>
          <Button look="lamp" type="submit" className="h-[66px] text-[23px]" disabled={isLoading || !online}>
            {isLoading ? "Signing in" : "Sign in"}
          </Button>
          <Button asChild look="plain" size="sm">
            <Link href="/auth/signup">New here? Make an account</Link>
          </Button>
        </div>
      </form>
    </AuthPage>
  );
}
