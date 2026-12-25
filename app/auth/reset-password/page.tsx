"use client";

import type React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import Image from "next/image";

const INVALID_LINK_MESSAGE =
  "This reset link is invalid or has expired. Please request a new one.";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const [supabase, setSupabase] = useState<any>(null);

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
    console.log("[v0] Supabase client initialized");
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
    console.log("[v0] Password reset attempt completed");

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
    <div className="min-h-screen pt-[var(--safe-area-inset-top)] pb-[var(--safe-area-inset-bottom)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Image
              src="/logo.svg"
              alt="Castd logo"
              width={32}
              height={32}
              className="h-8 w-8"
              priority
            />
            <h1 className="text-2xl font-bold text-white">Castd</h1>
          </div>
        </div>

        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-white text-center">
              Reset Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleResetPassword}>
              <div className="grid gap-2">
                <div className="space-y-1">
                  <Label htmlFor="password" className="text-sm text-slate-300">
                    New Password
                  </Label>
                  <Input
                    id="password"
                    placeholder="Enter your password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="confirmPassword"
                    className="text-sm text-slate-300"
                  >
                    Confirm Password
                  </Label>
                  <Input
                    id="confirmPassword"
                    placeholder="Confirm your password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-400"
                  />
                </div>
              </div>

              {error && (
                <p className="text-red-500 text-sm mt-4 text-center">{error}</p>
              )}
              <Button
                disabled={isLoading}
                className="w-full mt-6 bg-purple-600 hover:bg-purple-500 text-white"
              >
                {isLoading ? "Resetting Password..." : "Reset Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
