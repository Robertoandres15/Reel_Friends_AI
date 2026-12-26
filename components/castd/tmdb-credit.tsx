import { cn } from "@/lib/utils"
import { textLink } from "./button"

/** The words TMDB asks for wherever its data is used. */
export function TmdbCredit({ className }: { className?: string }) {
  return (
    <p className={cn("text-[14px] leading-[1.4] text-soft", className)}>
      Titles and artwork from{" "}
      <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" className={textLink}>
        TMDB
      </a>
      . This product uses the TMDB API but is not endorsed or certified by TMDB.
    </p>
  )
}
