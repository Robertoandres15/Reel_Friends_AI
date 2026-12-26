import Link from "next/link"
import { titleHref } from "@/components/now/api"
import type { Friend, Title } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { focusRing } from "./button"
import { Person } from "./person"
import { SmallPoster } from "./small-poster"

/** A row of posters that scrolls sideways. */
export function Shelf({ items }: { items: (Title & { friends?: Friend[] })[] }) {
  return (
    <ul className="-mx-6 -my-1 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
      {items.map((item) => (
        <li key={item.key} className="flex-none">
          <Link
            href={titleHref(item)}
            aria-label={item.friends ? `${item.title}, from ${item.friends.map((friend) => friend.name).join(", ")}` : item.title}
            className={cn("relative block", focusRing)}
          >
            <SmallPoster path={item.posterPath} title={item.title} className="h-[147px] w-[98px]" />
            {item.friends && <Person {...item.friends[0]} size={28} ring="cutout" decorative className="absolute bottom-[5px] left-[5px]" />}
          </Link>
        </li>
      ))}
    </ul>
  )
}
