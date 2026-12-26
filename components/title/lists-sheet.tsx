"use client"

import { type FormEvent, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Sheet } from "@/components/castd/sheet"
import { LIST_NAME_MAX, type MyList } from "@/lib/title/types"
import { cn } from "@/lib/utils"

type Props = {
  title: string
  lists: MyList[]
  busy: boolean
  problem: string | null
  onToggle: (list: MyList) => void
  /** Resolves to true once the list exists. */
  onCreate: (name: string) => Promise<boolean>
  onClose: () => void
}

/** My wishlists, with a check beside each one that has this title. */
export function ListsSheet({ title, lists, busy, problem, onToggle, onCreate, onClose }: Props) {
  const [name, setName] = useState("")
  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() && (await onCreate(name.trim()))) setName("")
  }

  return (
    <Sheet title={`Save ${title} to`} onClose={onClose}>
      <ul className="min-h-0 overflow-y-auto">
        {lists.map((list) => (
          <li key={list.id}>
            <button
              type="button"
              aria-pressed={!!list.itemId}
              aria-disabled={busy}
              onClick={() => !busy && onToggle(list)}
              className={cn("flex min-h-[52px] w-full items-center gap-3 border-t border-line py-3 text-left text-[18px]", focusRing, "focus-visible:-outline-offset-2")}
            >
              <span className="min-w-0 flex-1 break-words">{list.name}</span>
              <span className={cn("flex size-7 flex-none items-center justify-center rounded-full", list.itemId ? "bg-lamp text-house" : "border-[1.5px] border-rule")}>
                {list.itemId && <Icon name="check" size={18} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="flex flex-none items-end gap-2 border-t border-line pt-3">
        <label className="min-w-0 flex-1 text-[16px] text-soft">
          New list. Anyone can see it.
          <input
            value={name}
            maxLength={LIST_NAME_MAX}
            placeholder="Name"
            onChange={(event) => setName(event.target.value)}
            className={cn("mt-1.5 block h-12 w-full rounded-xl border-[1.5px] border-rule bg-house px-4 text-[17px] text-white placeholder:text-soft", focusRing, "focus-visible:outline-offset-0")}
          />
        </label>
        <Button type="submit" size="sm" disabled={busy || !name.trim()}>
          Create
        </Button>
      </form>
      <p role="alert" className="text-[16px] empty:hidden">
        {problem}
      </p>
      <Button look="lamp" className="flex-none" onClick={onClose}>
        Done
      </Button>
    </Sheet>
  )
}
