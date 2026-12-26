import { cn } from "@/lib/utils"
import { SafeImage } from "./safe-image"

/** Decorative: the title is always written next to it or in the link's label. */
export function SmallPoster({ path, title, className }: { path: string | null; title: string; className: string }) {
  const missing = (
    <span aria-hidden="true" className={cn("flex items-center justify-center overflow-hidden bg-panel p-1 text-center text-[12px] leading-tight text-soft", className)}>
      {title}
    </span>
  )
  if (!path) return missing
  return <SafeImage src={`https://image.tmdb.org/t/p/w342${path}`} alt="" className={cn("object-cover", className)} fallback={missing} />
}
