"use client"

import { type ReactNode, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { inviteUrl, shareInvite, type ShareResult } from "@/lib/share"
import { cn } from "@/lib/utils"
import { createInvite } from "./api"

/** Makes a link and opens the phone's share sheet. `sheet` must be on the page; `note` says what happened. */
export function useInvite(): { invite: () => void; busy: boolean; note: string | null; sheet: ReactNode } {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)

  const show = (result: ShareResult, made: string) => {
    setNote(result === "copied" ? "Invite copied. Paste it into a message." : null)
    // Some browsers only open the share sheet straight after a tap, so offer another one.
    setCode(result === "failed" ? made : null)
  }

  const invite = async () => {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      const made = await createInvite()
      show(await shareInvite(made), made)
    } catch {
      setNote("Couldn’t make an invite. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const sheet = code && (
    <Sheet title="Your invite is ready" onClose={() => setCode(null)}>
      <label className="text-[16px] text-soft">
        Send this link to a friend
        <input
          readOnly
          value={inviteUrl(code)}
          onFocus={(event) => event.target.select()}
          className={cn("mt-1.5 block h-12 w-full select-text rounded-xl border-[1.5px] border-rule bg-house px-4 text-[17px] text-white", focusRing)}
        />
      </label>
      <Button look="lamp" className="flex-none" onClick={async () => show(await shareInvite(code), code)}>
        Share link
      </Button>
      <Button look="plain" size="sm" className="flex-none" onClick={() => setCode(null)}>
        Close
      </Button>
    </Sheet>
  )
  return { invite, busy, note, sheet }
}
