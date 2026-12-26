"use client"

import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { cn } from "@/lib/utils"

type Props = {
  title: string
  lists: { id: string; name: string }[]
  onChoose: (listId: string) => void
  onClose: () => void
}

/** Moves the title just saved to another wishlist. */
export function ListSheet({ title, lists, onChoose, onClose }: Props) {
  return (
    <Sheet title={`Move ${title} to`} onClose={onClose}>
      <ul className="overflow-y-auto">
        {lists.map((list) => (
          <li key={list.id}>
            <button
              type="button"
              onClick={() => onChoose(list.id)}
              className={cn("min-h-[52px] w-full border-t border-line py-3 text-left text-[18px]", focusRing, "focus-visible:-outline-offset-2")}
            >
              {list.name}
            </button>
          </li>
        ))}
      </ul>
      <Button onClick={onClose}>Cancel</Button>
    </Sheet>
  )
}
