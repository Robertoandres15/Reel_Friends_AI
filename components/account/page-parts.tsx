"use client"

import Link from "next/link"
import { type ReactNode, useCallback, useEffect, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { ErrorState, LoadingState, OfflineNotice } from "@/components/castd/states"
import { TopNav } from "@/components/castd/top-nav"
import { call, HOUSE_ART } from "@/components/now/api"
import type { MeResponse } from "@/lib/account/types"
import { cn } from "@/lib/utils"

/** My photo and the counts. Screens open without them if they can't load. */
export function useMe() {
  const [data, setData] = useState<MeResponse>()
  const refresh = useCallback(() => {
    call<MeResponse>("/api/me").then(setData, (error) => console.error("Could not load the menu:", error))
  }, [])
  useEffect(refresh, [refresh])
  return { data, refresh }
}

type PageProps = { me?: MeResponse; children: ReactNode }

/** Everything behind the profile photo sits on the plain dark stage. */
export function AccountPage({ me, children }: PageProps) {
  return (
    // Clip, not hidden, so the buttons at the bottom can stay in view.
    <Stage art={HOUSE_ART} className="overflow-clip">
      <TopNav me={me?.me} matches={me?.matches} />
      <OfflineNotice />
      {children}
    </Stage>
  )
}

export const Column = ({ children, className }: { children: ReactNode; className?: string }) => (
  <main className={cn("mx-auto flex w-full max-w-[568px] flex-1 flex-col px-6 pb-[calc(var(--safe-bottom)+8px)] pt-4", className)}>{children}</main>
)

export function Heading({ title, back }: { title: string; back: { href: string; label: string } }) {
  return (
    <div className="flex items-start gap-1 pb-5">
      <Link href={back.href} aria-label={back.label} className={cn("-ml-3 flex size-11 flex-none items-center justify-center rounded-full", focusRing)}>
        <Icon name="back" size={24} />
      </Link>
      <h1 className="min-w-0 break-words text-[36px] font-medium leading-[1.15]">{title}</h1>
    </div>
  )
}

type LoadState = { status: "loading" } | { status: "error" }

/** For a screen that is still loading, or couldn't. */
export function AccountWaiting({ me, state, label, onRetry }: { me?: MeResponse; state: LoadState; label: string; onRetry: () => void }) {
  return (
    <AccountPage me={me}>
      {state.status === "loading" ? <LoadingState label={label} /> : <ErrorState onRetry={onRetry}>Something went wrong on our side. Nothing was lost.</ErrorState>}
    </AccountPage>
  )
}

const row = "flex min-h-[60px] w-full items-center gap-3 border-t border-line py-2 text-left text-[19px]"

/** A line that opens something. */
export function RowLink({ href, children, note }: { href: string; children: ReactNode; note?: ReactNode }) {
  const outside = /^(mailto|https?):/.test(href)
  const inside = (
    <>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {note && <span className="flex-none text-[17px] text-soft">{note}</span>}
      <Icon name="next" size={18} />
    </>
  )
  const className = cn(row, focusRing)
  if (outside) return <a href={href} className={className}>{inside}</a>
  return <Link href={href} className={className}>{inside}</Link>
}

/** A line that does something here. */
export function RowButton({ onClick, children, disabled }: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={cn(row, "disabled:opacity-50", focusRing)}>
      {children}
    </button>
  )
}

export const Section = ({ title, count, children, className }: { title: string; count?: number; children: ReactNode; className?: string }) => (
  <section className={cn("pt-8 first:pt-0", className)}>
    <h2 className="pb-2.5 text-[22px] font-medium leading-tight">
      {title}
      {!!count && <span className="font-normal text-soft"> {count}</span>}
    </h2>
    {children}
  </section>
)

/** The on and off line. The whole row is the switch. */
export function SwitchRow({ label, hint, on, busy, onChange }: { label: string; hint?: string; on: boolean; busy?: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={onChange} className={cn(row, "disabled:opacity-60", focusRing)}>
      <span className="min-w-0 flex-1">
        {label}
        {hint && <span className="block text-[16px] leading-[1.3] text-soft">{hint}</span>}
      </span>
      <span aria-hidden="true" className={cn("flex h-[31px] w-[52px] flex-none items-center rounded-full border-[1.5px] px-[3px]", on ? "justify-end border-white bg-white" : "border-rule")}>
        <span className={cn("size-[22px] rounded-full", on ? "bg-house" : "bg-white")} />
      </span>
    </button>
  )
}
