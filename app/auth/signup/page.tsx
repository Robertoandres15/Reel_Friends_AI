"use client";

import type React from "react";
import { AuthError, AuthPage, authActions, authForm } from "@/components/auth/auth-page";
import { Button, textLink } from "@/components/castd/button";
import { Field } from "@/components/castd/field";
import { useOnline } from "@/components/castd/states";
import { Sheet } from "@/components/castd/sheet";
import { createClient, clearSupabaseSession } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const TERMS = [
  ["1. Acceptance of Terms", "By accessing and using Castd, you accept and agree to be bound by the terms and provision of this agreement."],
  ["2. User Accounts", "You are responsible for maintaining the confidentiality of your account and password and for restricting access to your computer."],
  ["3. Content and Conduct", "Users must not post content that is illegal, harmful, threatening, abusive, harassing, defamatory, vulgar, obscene, or otherwise objectionable."],
  ["4. Privacy", "Your privacy is important to us. Please review our Privacy Policy, which also governs your use of the Service."],
  ["5. Intellectual Property", "The Service and its original content, features and functionality are and will remain the exclusive property of Castd and its licensors."],
  ["6. Termination", "We may terminate or suspend your account and bar access to the Service immediately, without prior notice or liability, under our sole discretion."],
  ["7. Disclaimer", "The information on this service is provided on an \"as is\" basis. To the fullest extent permitted by law, this Company excludes all representations, warranties, conditions and terms."],
  ["8. Changes to Terms", "We reserve the right, at our sole discretion, to modify or replace these Terms at any time."],
];

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const router = useRouter();
  const online = useOnline();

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
      clearSupabaseSession();

      await new Promise((resolve) => setTimeout(resolve, 300));

      const supabase = createClient();

      if (!supabase) {
        throw new Error(
          "Unable to connect to authentication service. Please try again later.",
        );
      }

      // Supabase stores emails lowercased; normalize so the session check
      // below can't fail on typed capitalization or a pasted trailing space
      const normalizedEmail = email.trim().toLowerCase();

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

      await new Promise((resolve) => setTimeout(resolve, 500));

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        console.error("[v0] No session after signup!");
        throw new Error("Session creation failed. Please try signing in.");
      }

      if (session.user.email?.toLowerCase() !== normalizedEmail) {
        throw new Error("Session verification failed. Please try signing in.");
      }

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
    <AuthPage title="Make your account">
      <form onSubmit={handleSignUp} className={authForm}>
        <Field label="Email" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" hint="At least 6 characters" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="Password again" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        <div className="flex items-start gap-2 pt-1 text-[17px] leading-[1.4] text-soft">
          <span className="-ml-2.5 -mt-2.5 flex size-11 flex-none items-center justify-center">
            <input id="terms" type="checkbox" checked={agreedToTerms} onChange={(e) => setAgreedToTerms(e.target.checked)} className="size-6 accent-white [color-scheme:dark] outline-offset-[3px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-white" />
          </span>
          <p>
            <label htmlFor="terms">I have read and agree to the </label>
            <button type="button" className={textLink} onClick={() => setShowTermsModal(true)}>
              Terms &amp; Conditions
            </button>{" "}
            and{" "}
            <Link href="/legal/privacy?from=signup" className={textLink}>
              Privacy Policy
            </Link>
          </p>
        </div>
        <AuthError>{error === "already_registered" ? "This email already has an account. Sign in instead." : error}</AuthError>
        <div className={authActions}>
          <Button look="lamp" type="submit" className="h-[66px] text-[23px]" disabled={isLoading || !online}>
            {isLoading ? "Making your account" : "Make account"}
          </Button>
          <Button asChild look="plain" size="sm">
            <Link href="/auth/login">Already on Castd? Sign in</Link>
          </Button>
        </div>
      </form>
      {showTermsModal && (
        <Sheet title="Terms &amp; Conditions" onClose={() => setShowTermsModal(false)}>
          <div tabIndex={0} role="region" aria-label="Terms" className="-mx-2 overflow-y-auto px-2 text-[17px] leading-[1.45] text-soft outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
            {TERMS.map(([heading, words]) => (
              <section key={heading} className="pb-4">
                <h3 className="pb-1 text-[18px] font-medium text-white">{heading}</h3>
                <p>{words}</p>
              </section>
            ))}
          </div>
          <Button className="flex-none" onClick={() => setShowTermsModal(false)}>
            Close
          </Button>
        </Sheet>
      )}
    </AuthPage>
  );
}
