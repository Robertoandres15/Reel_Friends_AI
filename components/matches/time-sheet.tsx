"use client"

import { useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { cn } from "@/lib/utils"

const pad = (n: number) => String(n).padStart(2, "0")
const dayValue = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const field = cn("mt-1.5 block h-[52px] w-full rounded-xl border-[1.5px] border-rule bg-house px-4 text-[18px] text-white [color-scheme:dark]", focusRing)

type Props = {
  title?: string
  action?: string
  /** The time being changed. */
  start?: string | null
  onSuggest: (startsAt: string) => void
  onClose: () => void
}

/** Uses the phone's own date and time pickers. */
export function TimeSheet({ title = "Suggest a time", action = "Suggest it", start, onSuggest, onClose }: Props) {
  const [day, setDay] = useState(() => {
    if (start) return dayValue(new Date(start))
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return dayValue(tomorrow)
  })
  const [time, setTime] = useState(() => (start ? `${pad(new Date(start).getHours())}:${pad(new Date(start).getMinutes())}` : "19:30"))
  const [problem, setProblem] = useState<string | null>(null)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const date = new Date(`${day}T${time}`) // No zone, so it is read as local time.
    if (Number.isNaN(date.getTime())) return setProblem("Choose a day and a time.")
    if (date.getTime() <= Date.now()) return setProblem("That time has passed. Choose a later one.")
    onSuggest(date.toISOString())
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 text-[16px] text-soft">
            Day
            <input type="date" required value={day} min={dayValue(new Date())} onChange={(event) => setDay(event.target.value)} className={field} />
          </label>
          <label className="min-w-0 text-[16px] text-soft">
            Time
            <input type="time" required value={time} onChange={(event) => setTime(event.target.value)} className={field} />
          </label>
        </div>
        <p role="alert" className="text-[16px] empty:hidden">
          {problem}
        </p>
        <Button look="lamp" type="submit">
          {action}
        </Button>
        <Button look="plain" size="sm" onClick={onClose}>
          Cancel
        </Button>
      </form>
    </Sheet>
  )
}
