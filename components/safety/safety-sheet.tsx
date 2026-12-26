"use client"

import { type FormEvent, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import { call } from "@/components/now/api"
import { type Reason, REASONS, type Subject } from "@/lib/safety/types"
import { cn } from "@/lib/utils"

export type SafetyTarget = { person: { id: string; name: string }; subject: Subject }

type Props = SafetyTarget & {
  /** Runs once the block is saved, before the sheet closes. */
  onBlocked: () => void
  onClose: () => void
}

const WORDS = { person: "this person", comment: "this comment", list: "this list" }

/** Report something, block who wrote it, or both. */
export function SafetySheet({ person, subject, onBlocked, onClose }: Props) {
  const online = useOnline()
  const [stage, setStage] = useState<"menu" | "report" | "reported" | "block">("menu")
  const [reason, setReason] = useState<Reason | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const go = (next: typeof stage) => {
    setFailed(false)
    setStage(next)
  }
  const run = async (work: () => Promise<unknown>, done: () => void) => {
    setBusy(true)
    setFailed(false)
    try {
      await work()
      done()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  const report = (event: FormEvent) => {
    event.preventDefault()
    run(() => call("/api/safety/report", "POST", { ...subject, reason }), () => go("reported"))
  }
  const block = () => run(() => call("/api/safety/block", "POST", { person: person.id }), onBlocked)

  const close = () => !busy && onClose()
  const problem = (
    <p role="alert" className="text-[17px] font-medium empty:hidden">
      {failed ? "That didn’t go through. Try again." : ""}
    </p>
  )

  if (stage === "menu")
    return (
      <Sheet title={`Report or block ${person.name}`} onClose={close}>
        <Button className="flex-none" onClick={() => go("report")}>
          Report {WORDS[subject.kind]}
        </Button>
        <Button className="flex-none" onClick={() => go("block")}>
          <span className="truncate">Block {person.name}</span>
        </Button>
        <Button look="plain" size="sm" className="flex-none" onClick={close}>
          Cancel
        </Button>
      </Sheet>
    )

  if (stage === "report")
    return (
      <Sheet title={`What’s wrong with ${WORDS[subject.kind]}?`} onClose={close}>
        <form onSubmit={report} className="-mx-6 flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-1">
          <fieldset className="border-b border-line">
            <legend className="sr-only">Reason</legend>
            {Object.entries(REASONS).map(([value, label]) => (
              <label key={value} className="flex min-h-[48px] items-center gap-3 border-t border-line text-[18px]">
                <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value as Reason)} className={cn("size-5 flex-none accent-lamp", focusRing)} />
                {label}
              </label>
            ))}
          </fieldset>
          {problem}
          <Button look="lamp" type="submit" className="flex-none" disabled={!reason || busy || !online}>
            {busy ? "Sending" : "Send report"}
          </Button>
          <Button look="plain" size="sm" className="flex-none" disabled={busy} onClick={() => go("menu")}>
            Back
          </Button>
        </form>
      </Sheet>
    )

  if (stage === "reported")
    return (
      <Sheet title="Thanks for telling us" onClose={close}>
        <p role="status" className="text-[18px] leading-[1.4] text-soft">
          We’ll look into it. {person.name} won’t know you reported it.
        </p>
        <Button className="flex-none" onClick={() => go("block")}>
          <span className="truncate">Block {person.name} too</span>
        </Button>
        <Button look="plain" size="sm" className="flex-none" onClick={close}>
          Done
        </Button>
      </Sheet>
    )

  return (
    <Sheet title={`Block ${person.name}?`} onClose={close}>
      <p className="text-[18px] leading-[1.4] text-soft">
        You won’t be friends any more, and you won’t see each other’s lists, comments or matches. We won’t tell them. You can unblock them in Settings.
      </p>
      {problem}
      <Button look="lamp" className="flex-none" disabled={busy || !online} onClick={block}>
        {busy ? "Blocking" : "Block"}
      </Button>
      <Button look="plain" size="sm" className="flex-none" disabled={busy} onClick={close}>
        Cancel
      </Button>
    </Sheet>
  )
}
