"use client"

import Link from "next/link"
import { useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Person } from "@/components/castd/person"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import type { Friend } from "@/lib/now/types"
import { cn } from "@/lib/utils"

type Props = { name: string; friends: Friend[]; busy: boolean; problem: string | null; onSend: (people: Friend[]) => void; onClose: () => void }

/** Sends friends a notification that opens the list. */
export function ShareSheet({ name, friends, busy, problem, onSend, onClose }: Props) {
  const online = useOnline()
  const [chosen, setChosen] = useState<string[]>([])
  const toggle = (id: string) => setChosen((now) => (now.includes(id) ? now.filter((each) => each !== id) : [...now, id]))

  return (
    <Sheet title={`Share ${name}`} onClose={onClose}>
      {friends.length === 0 ? (
        <>
          <p className="text-[18px] text-soft">Add a friend first, then you can send them this list.</p>
          <Button asChild look="lamp">
            <Link href="/friends">Add a friend</Link>
          </Button>
        </>
      ) : (
        <>
          <ul className="-mx-1 min-h-0 overflow-y-auto px-1">
            {friends.map((friend) => {
              const on = chosen.includes(friend.id)
              return (
                <li key={friend.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(friend.id)}
                    className={cn("flex min-h-[56px] w-full items-center gap-3 border-t border-line py-2 text-left text-[18px]", focusRing, "focus-visible:-outline-offset-2")}
                  >
                    <Person {...friend} size={36} decorative />
                    <span className="min-w-0 flex-1 truncate">{friend.name}</span>
                    <span className={cn("flex size-7 flex-none items-center justify-center rounded-full", on ? "bg-lamp text-house" : "border-[1.5px] border-rule")}>
                      {on && <Icon name="check" size={18} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p role="alert" className="text-[16px] empty:hidden">
            {problem}
          </p>
          <Button look="lamp" className="flex-none" disabled={busy || !online || chosen.length === 0} onClick={() => onSend(friends.filter((friend) => chosen.includes(friend.id)))}>
            {chosen.length > 1 ? `Send to ${chosen.length} friends` : "Send"}
          </Button>
        </>
      )}
      <Button look="plain" size="sm" className="flex-none" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  )
}
