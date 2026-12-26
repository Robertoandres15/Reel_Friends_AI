import { cn } from "@/lib/utils"
import { SafeImage } from "./safe-image"

// Most people have no photo, so initials are the normal case. White text passes 4.5:1 on each.
export const INITIAL_COLORS = ["#8A3F2D", "#2D6152", "#40508C", "#7A5418", "#77396B", "#2B6177"]

const colorFor = (id: string) =>
  INITIAL_COLORS[[...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % INITIAL_COLORS.length]

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words
  return letters.map((word) => [...word][0].toUpperCase()).join("") || "?"
}

const rings = {
  black: "0 0 0 3px #090B0E",
  white: "0 0 0 3px #FFFFFF",
  lamp: "0 0 0 3px #FFE2A8",
  cutout: "0 0 0 2px #090B0E",
}

export type PersonProps = {
  id: string
  name: string
  photo?: string | null
  size?: number
  ring?: keyof typeof rings
  /** Set when the name is already written next to the picture. */
  decorative?: boolean
  className?: string
}

export function Person({ id, name, photo, size = 46, ring, decorative, className }: PersonProps) {
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(
        "flex flex-none select-none items-center justify-center overflow-hidden rounded-full font-medium leading-none text-white",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.4),
        backgroundColor: colorFor(id),
        boxShadow: ring && rings[ring],
      }}
    >
      {photo ? <SafeImage src={photo} alt="" className="size-full object-cover" fallback={initials(name)} /> : initials(name)}
    </span>
  )
}
