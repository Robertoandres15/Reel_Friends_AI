"use client"

import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Sheet } from "@/components/castd/sheet"
import type { ListCard } from "@/lib/lists/types"
import { titleCount } from "@/lib/lists/words"
import { cn } from "@/lib/utils"

type Props = { lists: ListCard[]; current: string; onChoose: (id: string) => void; onNew: () => void; onClose: () => void }

/** Jumps straight to a list, for people with many. */
export function AllListsSheet({ lists, current, onChoose, onNew, onClose }: Props) {
  const groups = [
    { heading: "Wishlists", lists: lists.filter((list) => list.type === "wishlist") },
    { heading: "I recommend", lists: lists.filter((list) => list.type === "recommendations") },
  ].filter((group) => group.lists.length > 0)
  return (
    <Sheet title="Your lists" onClose={onClose}>
      <div className="-mx-1 min-h-0 overflow-y-auto px-1">
        {groups.map((group) => (
          <section key={group.heading}>
            <h3 className="py-2 text-[16px] text-soft">{group.heading}</h3>
            <ul>
              {group.lists.map((list) => (
                <li key={list.id}>
                  <button
                    type="button"
                    aria-current={list.id === current || undefined}
                    onClick={() => onChoose(list.id)}
                    className={cn("flex min-h-[56px] w-full items-center gap-3 border-t border-line py-2 text-left", focusRing, "focus-visible:-outline-offset-2")}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={cn("block break-words text-[18px] leading-[1.25]", list.id === current && "font-semibold text-lamp")}>{list.name}</span>
                      <span className="block text-[16px] text-soft">{titleCount(list.count)}</span>
                    </span>
                    <Icon name={list.isPublic ? "globe" : "lock"} size={18} />
                    <span className="sr-only">{list.isPublic ? "Public" : "Private"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Button look="lamp" className="flex-none" onClick={onNew}>
        <Icon name="plus" />
        New list
      </Button>
    </Sheet>
  )
}
