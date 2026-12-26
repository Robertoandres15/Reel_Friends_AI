"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { claimInvite } from "./api"

/** Before these are done there is no account, or no name to show the sender. Day one claims it itself. */
const TOO_EARLY = ["/auth", "/onboarding", "/invite", "/start"]

/** Finishes an invite for someone who already had an account and only needed to sign in. */
export function InviteClaimer() {
  const path = usePathname()
  useEffect(() => {
    if (path !== "/" && !TOO_EARLY.some((start) => path.startsWith(start))) void claimInvite()
  }, [path])
  return null
}
