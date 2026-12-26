"use client"

import { type FormEvent, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { NOTE_MAX, type TitleSocial } from "@/lib/title/types"
import { cn } from "@/lib/utils"

type Props = {
  title: string
  current: TitleSocial["recommendation"]
  busy: boolean
  problem: string | null
  onSend: (note: string) => void
  onStop: () => void
  onClose: () => void
}

/** The note becomes the quote friends see on their Now screen. */
export function RecommendSheet({ title, current, busy, problem, onSend, onStop, onClose }: Props) {
  const [note, setNote] = useState(current?.note?.slice(0, NOTE_MAX) ?? "")
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSend(note.trim())
  }

  return (
    <Sheet title={current ? `You recommend ${title}` : `Recommend ${title}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="text-[16px] text-soft">
          Why should they watch it? Optional.
          <textarea
            rows={3}
            value={note}
            maxLength={NOTE_MAX}
            placeholder="Go in blind."
            onChange={(event) => setNote(event.target.value)}
            className={cn("mt-1.5 block w-full resize-none rounded-xl border-[1.5px] border-rule bg-house p-4 text-[18px] leading-[1.35] text-white placeholder:text-soft", focusRing, "focus-visible:outline-offset-0")}
          />
          <span className="mt-1 block text-right">
            {note.length} of {NOTE_MAX}
          </span>
        </label>
        <p role="alert" className="text-[16px] empty:hidden">
          {problem}
        </p>
        <Button look="lamp" type="submit" disabled={busy}>
          {current ? "Save note" : "Recommend"}
        </Button>
        {current && (
          <Button disabled={busy} onClick={onStop}>
            Stop recommending
          </Button>
        )}
        <Button look="plain" size="sm" onClick={onClose}>
          Cancel
        </Button>
      </form>
    </Sheet>
  )
}
