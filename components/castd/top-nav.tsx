"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { focusRing } from "./button"
import { Person } from "./person"
import { Wordmark } from "./wordmark"

const links = [
  { href: "/now", label: "Now" },
  { href: "/matches", label: "Matches" },
  { href: "/lists", label: "Lists" },
  { href: "/search", label: "Search" },
]

type Props = {
  matches?: number
  /** Marks a section as open when the address alone doesn't show it. */
  section?: string
  /** Missing while the page loads. */
  me?: { id: string; name: string; photo?: string | null }
  /** Black text, for bright artwork. */
  ink?: boolean
}

export function TopNav({ matches = 0, section, me, ink }: Props) {
  const pathname = usePathname()
  const path = section ?? pathname

  return (
    <nav aria-label="Main" className={cn("relative z-20 flex items-center gap-[clamp(10px,4.6vw,24px)] pl-gutter pr-3.5 pt-[var(--safe-top)] lg:gap-[34px] lg:pb-7 lg:pr-[calc(var(--gutter)-7px)] lg:pt-7", ink ? "text-house lg:text-white [&_a:focus-visible]:outline-house lg:[&_a:focus-visible]:outline-white" : "text-white")}>
      <Wordmark size="md" beam="bg-lamp" className="hidden lg:block" />
      {links.map(({ href, label }) => {
        const active = path === href || path.startsWith(`${href}/`)
        const waiting = href === "/matches" && matches > 0
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={waiting ? `${label}, ${matches} waiting` : undefined}
            className={cn(
              "flex h-11 min-w-[44px] items-center whitespace-nowrap rounded-sm text-[19px] lg:text-[20px]",
              active && "font-semibold underline decoration-2 underline-offset-8",
              focusRing,
            )}
          >
            {waiting ? `${label} ${matches}` : label}
          </Link>
        )
      })}
      <Link
        href="/profile"
        aria-label="You"
        className={cn("ml-auto flex size-11 flex-none items-center justify-center rounded-full lg:[.has-side_&]:hidden", focusRing)}
      >
        {me ? <Person {...me} size={30} decorative /> : <span className="size-[30px] rounded-full bg-line" />}
      </Link>
    </nav>
  )
}
