"use client";

import type React from "react";
import { AuthError, AuthPage, authActions, authForm } from "@/components/auth/auth-page";
import { Button } from "@/components/castd/button";
import { Field } from "@/components/castd/field";
import { useOnline } from "@/components/castd/states";
import type { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const INVALID_LINK_MESSAGE =
  "This reset link is invalid or has expired. Please request a new one.";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const online = useOnline();
  const [supabase, setSupabase] = useState<ReturnType<typeof createClient> | null>(null);

  const { toast } = useToast();

  useEffect(() => {
    async function initializeSupabase() {
      try {
        const { createClient } = await import("@/lib/supabase/client");
        const client = createClient();

        // Links requested in the native app carry the session in the URL hash.
        // The web client only accepts PKCE links and ignores these, so apply
        // the session here. Otherwise the update would fail, or change the
        // password of whichever account is already signed in.
        const params = new URLSearchParams(window.location.hash.slice(1));
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");

        if (params.get("type") === "recovery" && accessToken && refreshToken) {
          const { error } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          // Don't leave the tokens in the address bar or history.
          window.history.replaceState(
            window.history.state,
            "",
            window.location.pathname,
          );
          if (error) {
            setError(INVALID_LINK_MESSAGE);
            return;
          }
        } else if (params.get("error")) {
          setError(INVALID_LINK_MESSAGE);
          return;
        }

        setSupabase(client);
      } catch (error) {
        console.error("[v0] Failed to initialize Supabase client:", error);
      }
    }

    initializeSupabase();
  }, []);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);

    if (!password || !confirmPassword) {
      setError("Please fill in all fields");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      setError(error.message);
      setIsLoading(false);
      return;
    }
    toast({
      title: "Success",
      description: "Password updated successfully",
    });

    router.push("/feed");
    setIsLoading(false);
  };

  return (
    <AuthPage title="Set a new password">
      <form onSubmit={handleResetPassword} className={authForm}>
        <Field label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="New password again" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        <AuthError>{error}</AuthError>
        <div className={authActions}>
          <Button look="lamp" type="submit" className="h-[66px] text-[23px]" disabled={isLoading || !online}>
            {isLoading ? "Saving" : "Save password"}
          </Button>
          {error === INVALID_LINK_MESSAGE && (
            <Button asChild>
              <Link href="/auth/forgot-password">Get a new link</Link>
            </Button>
          )}
        </div>
      </form>
    </AuthPage>
  );
}
