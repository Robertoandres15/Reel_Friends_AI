"use client"

import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { focusRing } from "./button"
import { Icon, type IconName } from "./icons"

export function RoundButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn("flex size-[46px] flex-none items-center justify-center rounded-full bg-house text-white", focusRing)}
    >
      <Icon name={icon} size={icon === "back" ? 24 : 22} />
    </button>
  )
}

/** Back on the left, and a page's own buttons on the right. */
export function TopButtons({ home = "/", children }: { /** Where Back goes for someone who opened a link. */ home?: string; children?: ReactNode }) {
  const router = useRouter()
  const back = () => (window.history.length > 1 ? router.back() : router.push(home))
  return (
    <div className="relative z-10 flex justify-between px-3.5 pt-[var(--safe-top)]">
      <RoundButton icon="back" label="Back" onClick={back} />
      <div className="flex gap-2">{children}</div>
    </div>
  )
}
