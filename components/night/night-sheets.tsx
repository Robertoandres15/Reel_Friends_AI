"use client"

import { type FormEvent, type ReactNode, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Sheet } from "@/components/castd/sheet"
import type { NightChange } from "@/lib/matches/night"
import { DETAIL_MAX, type NightPage } from "@/lib/matches/types"
import { placeName, planLine } from "@/lib/matches/words"
import { cn } from "@/lib/utils"

const field = cn("mt-1.5 block h-[52px] w-full rounded-xl border-[1.5px] border-rule bg-house px-4 text-[18px] text-white placeholder:text-soft/70", focusRing, "focus-visible:outline-offset-0")

type Props = { page: NightPage; onSave: (change: NightChange) => void; onClose: () => void }

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        onClick={onClick}
        className={cn("flex min-h-[52px] w-full items-center justify-between gap-3 border-t border-line py-2.5 text-left text-[18px]", focusRing, "focus-visible:-outline-offset-2")}
      >
        <span className="min-w-0 break-words">{children}</span>
        {on && <Icon name="check" size={22} />}
      </button>
    </li>
  )
}

function Line({ label, start, placeholder, empty, onSave }: { label: string; start: string; placeholder: string; /** May be saved blank. */ empty?: boolean; onSave: (text: string) => void }) {
  const [text, setText] = useState(start)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim() || empty) onSave(text.trim())
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="text-[16px] text-soft">
        {label}
        <input value={text} maxLength={DETAIL_MAX} autoComplete="off" placeholder={placeholder} onChange={(event) => setText(event.target.value)} className={field} />
      </label>
      <Button look="lamp" type="submit" disabled={!text.trim() && !empty}>
        Save
      </Button>
    </form>
  )
}

export function WhereSheet({ page, onSave, onClose }: Props) {
  const { match, hostId, place } = page
  return (
    <Sheet title="Where are you watching?" onClose={onClose}>
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-1 pb-1">
        <ul>
          {[match.me, ...match.friends].map((person) => (
            <Choice key={person.id} on={hostId === person.id} onClick={() => onSave({ where: { hostId: person.id } })}>
              {placeName(match, person.id, null)}
            </Choice>
          ))}
        </ul>
        <Line label="Somewhere else" start={place ?? ""} placeholder="The big sofa at work" onSave={(text) => onSave({ where: { place: text } })} />
      </div>
    </Sheet>
  )
}

export function ServiceSheet({ page, onSave, onClose }: Props) {
  return (
    <Sheet title="What are you watching on?" onClose={onClose}>
      <ul className="min-h-0 overflow-y-auto">
        {page.services.map((service) => (
          <Choice key={service.name} on={service.name === page.service} onClick={() => onSave({ service: service.name })}>
            {planLine(page.match, service)}
          </Choice>
        ))}
      </ul>
      <p className="text-[14px] text-soft">US services, from JustWatch</p>
    </Sheet>
  )
}

export function NoteSheet({ page, onSave, onClose }: Props) {
  return (
    <Sheet title="Bringing something?" onClose={onClose}>
      <Line empty label="Everyone in the match can see this" start={page.notes[page.match.me.id] ?? ""} placeholder="Bringing dumplings" onSave={(note) => onSave({ note })} />
    </Sheet>
  )
}

export function MoreSheet({ onTime, onCancel, onClose }: { onTime: () => void; onCancel: () => void; onClose: () => void }) {
  return (
    <Sheet title="This night" onClose={onClose}>
      <Button onClick={onTime}>Change the time</Button>
      <Button onClick={onCancel}>Call it off</Button>
      <Button look="plain" size="sm" onClick={onClose}>
        Close
      </Button>
    </Sheet>
  )
}
