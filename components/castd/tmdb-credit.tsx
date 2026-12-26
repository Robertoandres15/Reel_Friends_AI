import { cn } from "@/lib/utils"
import { focusRing } from "./button"

/** The logo and words TMDB asks for wherever its data is used. The logo file is theirs, unchanged. */
export function TmdbCredit({ className }: { className?: string }) {
  return (
    <div className={cn("text-[14px] leading-[1.4] text-soft", className)}>
      <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" className={cn("inline-flex min-h-[44px] items-center rounded-sm", focusRing)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small drawing, nothing to resize */}
        <img src="/tmdb.svg" alt="TMDB" width={123} height={16} />
      </a>
      <p>Titles and artwork from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  )
}
