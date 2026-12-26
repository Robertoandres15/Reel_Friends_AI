"use client"

import { AnswerError, call, SignedOutError } from "@/components/now/api"
import type { AcceptResponse, InvitePreview } from "@/lib/invites/types"

export const createInvite = () => call<{ code: string }>("/api/invite", "POST").then(({ code }) => code)

const missing = (error: unknown) => {
  if (error instanceof AnswerError && (error.status === 404 || error.status === 400)) return null
  throw error
}

/** Null when the link doesn't lead anywhere. */
export const getInvite = (code: string) => call<InvitePreview>(`/api/invite?code=${encodeURIComponent(code)}`).catch(missing)
export const acceptInvite = (code: string) => call<AcceptResponse>("/api/invite/accept", "POST", { code }).catch(missing)

const KEY = "castd-invite"
const KEPT_FOR = 86_400_000

/** Remembers an accepted invite while someone makes an account or signs in. */
export function keepInvite(code: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }))
  } catch {
    // Private windows can refuse storage. They can still open the link again once signed in.
  }
}

async function claim() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as { code: string; at: number } | null
    if (!kept) return
    // A day later it may be someone else on a shared computer.
    if (Date.now() - kept.at < KEPT_FOR) await acceptInvite(kept.code)
    localStorage.removeItem(KEY)
  } catch (error) {
    // Kept for the next screen when signed out or offline.
    if (!(error instanceof SignedOutError)) console.error("Could not use the invite yet:", error)
  }
}

let running: Promise<void> | null = null
/** Uses a remembered invite, if there is one. Never throws. */
export const claimInvite = () => (running ??= claim().finally(() => (running = null)))
