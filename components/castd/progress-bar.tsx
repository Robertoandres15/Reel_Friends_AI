import Link from "next/link"
import { cn } from "@/lib/utils"
import { focusRing } from "./button"

/** More lines than this stop being readable; the label keeps the true number. */
const MAX_SEGMENTS = 10

export type ProgressGroup = { key: string; label: string; count: number }

type Props = {
  groups: ProgressGroup[]
  /** The group being shown, and the position inside it. */
  current?: { key: string; index: number }
  /** Use on a colored background, where the grey lines would disappear. */
  onColor?: boolean
  /** Opens something here instead of the Everything page. */
  onOpen?: () => void
  label?: string
}

export function ProgressBar({ groups, current, onColor, onOpen, label }: Props) {
  const shown = groups.filter((group) => group.count > 0)
  if (shown.length === 0) return null

  const outer = {
    "aria-label": `${label ?? "See everything waiting"}: ${shown.map((group) => group.label).join(", ")}`,
    className: cn("-my-2.5 flex min-h-[44px] gap-3.5 rounded-sm py-2.5 text-left", focusRing),
  }
  const lines = shown.map((group) => {
    const active = group.key === current?.key
    const segments = Math.min(group.count, MAX_SEGMENTS)
    const lit = active ? Math.floor((current!.index * segments) / group.count) : -1
    return (
      <span key={group.key} className="flex min-w-fit flex-col gap-[7px]" style={{ flex: `${segments} 1 0%` }}>
        <span className="flex gap-[3px]">
          {Array.from({ length: segments }, (_, i) => (
            <span key={i} className={cn("h-[3px] flex-1", i === lit ? "bg-white" : onColor ? "bg-white/50" : "bg-rule")} />
          ))}
        </span>
        <span className={cn("whitespace-nowrap text-[14px] leading-[1.2]", active ? "font-semibold text-white" : "text-quiet")}>
          {group.label}
        </span>
      </span>
    )
  })

  return onOpen ? (
    <button type="button" onClick={onOpen} {...outer}>
      {lines}
    </button>
  ) : (
    <Link href="/everything" {...outer}>
      {lines}
    </Link>
  )
}
