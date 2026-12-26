import Link from "next/link"
import { Stage } from "@/components/castd/artwork"
import { textLink } from "@/components/castd/button"
import { TmdbCredit } from "@/components/castd/tmdb-credit"
import { TopButtons } from "@/components/castd/top-buttons"
import { HOUSE_ART } from "@/components/now/house"
import { SUPPORT_EMAIL } from "@/lib/config"

export const metadata = {
  title: "Support — Castd",
  description: "Get help with Castd: account questions, troubleshooting, and contact information.",
}

const faqs = [
  {
    q: "How do I create an account?",
    a: "Make an account with your email address, choose a username, and save a few titles you want to watch.",
  },
  {
    q: "How do I add friends?",
    a: "Tap your photo, then Friends. Search by name or username, or text an invite. Once you're friends, what they recommend shows up in Now.",
  },
  {
    q: "How do mutual matches work?",
    a: "When you and a friend both save the same movie or show, it becomes a match. When everyone in it says yes, you can pick a time together.",
  },
  {
    q: "How do I report or block someone?",
    a: "Open their profile, their list or their comment and choose Report or block. Blocking ends the friendship and hides you from each other. To undo it, go to Settings, then Blocked people.",
  },
  {
    q: "How do I reset my password?",
    a: "On the sign-in screen, tap Forgot your password? and enter your email. We'll send you a link to set a new one.",
  },
  {
    q: "How do I delete my account?",
    a: "Go to Settings, then Sign-in and security, and tap Delete account. It's deleted right away. If you can't sign in, email us and we'll delete it within 30 days.",
  },
]

export default function SupportPage() {
  return (
    <Stage art={HOUSE_ART}>
      <TopButtons />
      <main className="mx-auto w-full max-w-[568px] px-6 pb-[calc(var(--safe-bottom)+16px)] pt-4">
        <h1 className="text-[44px] font-medium leading-[1.02]">How can we help?</h1>
        <p className="pb-8 pt-3 text-[18px] leading-[1.4] text-soft">
          Email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={textLink}>
            {SUPPORT_EMAIL}
          </a>{" "}
          and we’ll get back to you within 1–2 business days.
        </p>
        {faqs.map(({ q, a }) => (
          <section key={q} className="border-t border-line py-5">
            <h2 className="text-[20px] font-medium leading-tight">{q}</h2>
            <p className="pt-1.5 text-[18px] leading-[1.45] text-soft">{a}</p>
          </section>
        ))}
        <nav aria-label="More" className="flex flex-wrap gap-x-6 border-t border-line pt-3 text-[17px]">
          {[["/legal/privacy", "Privacy Policy"], ["/legal/terms", "Terms of Service"], ["/", "Home"]].map(([href, label]) => (
            <Link key={href} href={href} className={`${textLink} flex min-h-[44px] items-center`}>
              {label}
            </Link>
          ))}
        </nav>
        <TmdbCredit className="pt-3" />
      </main>
    </Stage>
  )
}
