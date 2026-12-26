import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Keeps the headline, beam and faces lined up below any notch. Coordinates inside match the 393x852 design. */
export function Band({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top)-59px)] h-0 short:top-[calc(var(--safe-top)-95px)] lg:top-0 lg:short:-top-9", className)}>
      {children}
    </div>
  )
}

/** The light itself, 852px tall. Its lamp hangs just past the right edge. */
export function BeamLight() {
  return (
    <svg aria-hidden="true" width="100%" height="852" viewBox="0 0 393 852" preserveAspectRatio="none" className="block">
      <path d="M423 324 L-30 215 L-30 445Z" fill="#FFF6DC" opacity="0.78" />
      <path d="M423 324 L-30 258 L-30 358Z" fill="#FFFFFF" opacity="0.78" />
    </svg>
  )
}
