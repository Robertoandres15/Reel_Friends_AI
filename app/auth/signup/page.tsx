"use client";

import type React from "react";

import { createClient, clearSupabaseSession } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const router = useRouter();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      setIsLoading(false);
      return;
    }

    if (!agreedToTerms) {
      setError(
        "You must agree to the Terms & Conditions and Privacy Policy to create an account",
      );
      setIsLoading(false);
      return;
    }

    try {
      console.log("[v0] === SIGNUP PROCESS START ===");
      console.log("[v0] Step 1: Clearing all existing session data");
      clearSupabaseSession();

      await new Promise((resolve) => setTimeout(resolve, 300));

      console.log("[v0] Step 2: Creating fresh Supabase client");
      const supabase = createClient();

      if (!supabase) {
        throw new Error(
          "Unable to connect to authentication service. Please try again later.",
        );
      }

      // Supabase stores emails lowercased; normalize so the session check
      // below can't fail on typed capitalization or a pasted trailing space
      const normalizedEmail = email.trim().toLowerCase();

      console.log("[v0] Step 3: Starting signup for email:", normalizedEmail);

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: process.env.NEXT_PUBLIC_SITE_URL
            ? `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`
            : process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ||
              `${window.location.origin}/auth/callback`,
          data: {
            email_confirm: false,
          },
        },
      });

      if (error) {
        console.error("[v0] Signup error:", error);
        const errorMessage = error.message.toLowerCase();
        if (
          errorMessage.includes("already") ||
          errorMessage.includes("registered") ||
          errorMessage.includes("exists") ||
          error.status === 422
        ) {
          setError("already_registered");
          setIsLoading(false);
          return;
        }

        throw error;
      }

      if (!data.user) {
        throw new Error("Account creation failed. Please try again.");
      }

      console.log("[v0] Step 4: Signup successful for user:", {
        id: data.user.id,
        email: data.user.email,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));

      console.log("[v0] Step 5: Verifying session");
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        console.error("[v0] No session after signup!");
        throw new Error("Session creation failed. Please try signing in.");
      }

      if (session.user.email?.toLowerCase() !== normalizedEmail) {
        console.error("[v0] Session email mismatch after signup!", {
          expectedEmail: normalizedEmail,
          sessionEmail: session.user.email,
        });
        throw new Error("Session verification failed. Please try signing in.");
      }

      console.log("[v0] Step 6: Session verified successfully");
      console.log("[v0] Step 7: Redirecting to onboarding");
      console.log("[v0] === SIGNUP PROCESS COMPLETE ===");

      router.replace("/onboarding");
    } catch (error: unknown) {
      console.error("[v0] Signup process failed:", error);
      if (
        error instanceof Error &&
        error.message.includes("Your project's URL and API key are required")
      ) {
        setError(
          "Authentication service is currently unavailable. Please contact support.",
        );
      } else {
        setError(error instanceof Error ? error.message : "An error occurred");
      }
    } finally {
      setIsLoading(false);
    }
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
          <p className="text-slate-300">Join the movie community</p>
        </div>

        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-white text-center">
              Create Account
            </CardTitle>
            <CardDescription className="text-slate-300 text-center">
              Start your movie discovery journey
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignUp}>
              <div className="grid gap-2">
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-sm text-slate-300">
                    Email
                  </Label>
                  <Input
                    id="email"
                    placeholder="Enter your email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="password" className="text-sm text-slate-300">
                    Password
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

              <div className="flex items-start space-x-2 mt-4">
                <Checkbox
                  id="terms"
                  checked={agreedToTerms}
                  onCheckedChange={(checked) =>
                    setAgreedToTerms(checked as boolean)
                  }
                  className="border-white/20 data-[state=checked]:bg-purple-600 data-[state=checked]:border-purple-600 mt-0.5"
                />
                <div className="grid gap-1.5 leading-none">
                  <Label
                    htmlFor="terms"
                    className="text-sm text-slate-300 leading-relaxed cursor-pointer"
                  >
                    I have read and agree to the{" "}
                    <Dialog
                      open={showTermsModal}
                      onOpenChange={setShowTermsModal}
                    >
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          className="text-purple-400 hover:text-purple-300 underline"
                        >
                          Terms & Conditions
                        </button>
                      </DialogTrigger>
                      <DialogContent className="max-w-4xl max-h-[80vh] bg-slate-900 border-slate-700">
                        <DialogHeader>
                          <DialogTitle className="text-white">
                            Terms & Conditions
                          </DialogTitle>
                          <DialogDescription className="text-slate-300">
                            Please read our terms and conditions carefully
                          </DialogDescription>
                        </DialogHeader>
                        <ScrollArea className="h-[60vh] pr-4">
                          <div className="text-slate-300 space-y-4 text-sm">
                            <h3 className="text-lg font-semibold text-purple-400">
                              1. Acceptance of Terms
                            </h3>
                            <p>
                              By accessing and using Castd, you accept and agree
                              to be bound by the terms and provision of this
                              agreement.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              2. User Accounts
                            </h3>
                            <p>
                              You are responsible for maintaining the
                              confidentiality of your account and password and
                              for restricting access to your computer.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              3. Content and Conduct
                            </h3>
                            <p>
                              Users must not post content that is illegal,
                              harmful, threatening, abusive, harassing,
                              defamatory, vulgar, obscene, or otherwise
                              objectionable.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              4. Privacy
                            </h3>
                            <p>
                              Your privacy is important to us. Please review our
                              Privacy Policy, which also governs your use of the
                              Service.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              5. Intellectual Property
                            </h3>
                            <p>
                              The Service and its original content, features and
                              functionality are and will remain the exclusive
                              property of Castd and its licensors.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              6. Termination
                            </h3>
                            <p>
                              We may terminate or suspend your account and bar
                              access to the Service immediately, without prior
                              notice or liability, under our sole discretion.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              7. Disclaimer
                            </h3>
                            <p>
                              The information on this service is provided on an
                              "as is" basis. To the fullest extent permitted by
                              law, this Company excludes all representations,
                              warranties, conditions and terms.
                            </p>

                            <h3 className="text-lg font-semibold text-purple-400">
                              8. Changes to Terms
                            </h3>
                            <p>
                              We reserve the right, at our sole discretion, to
                              modify or replace these Terms at any time.
                            </p>
                          </div>
                        </ScrollArea>
                      </DialogContent>
                    </Dialog>{" "}
                    and{" "}
                    <Link
                      href="/legal/privacy?from=signup"
                      className="text-purple-400 hover:text-purple-300 underline"
                    >
                      Privacy Policy
                    </Link>
                  </Label>
                </div>
              </div>

              {error && error === "already_registered" ? (
                <div className="mt-4 p-4 bg-orange-500/10 border border-orange-500/20 rounded-lg">
                  <p className="text-orange-400 text-sm text-center mb-2">
                    This email is already registered.
                  </p>
                  <div className="flex gap-2 justify-center">
                    <Link href="/auth/login">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="bg-purple-600 hover:bg-purple-500 text-white border-purple-500"
                      >
                        Sign In Instead
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : error ? (
                <p className="text-red-500 text-sm mt-4 text-center">{error}</p>
              ) : null}
              <Button
                disabled={isLoading}
                className="w-full mt-6 bg-purple-600 hover:bg-purple-500 text-white"
              >
                {isLoading ? "Creating Account..." : "Create Account"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <div className="mt-6 text-center">
          <p className="text-slate-300">
            Already have an account?{" "}
            <Link
              href="/auth/login"
              className="text-purple-400 hover:text-purple-300 underline"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
