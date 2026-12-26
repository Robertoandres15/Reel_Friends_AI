import type { ReactNode } from "react"
import type { Art } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { SafeImage } from "./safe-image"

const NOTHING = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="

/**
 * Only the picture or color. Also used on its own, behind the title being swiped away.
 * On the website, wide artwork takes over. `wide` lets it replace a poster's color too.
 */
export function StageArt({ art, wide: overPoster }: { art: Art; wide?: boolean }) {
  const { wide } = art
  if (art.kind === "poster") {
    return (
      <div className="absolute inset-0 -z-10" style={{ backgroundColor: art.background }}>
        {overPoster && wide && (
          <div className="absolute inset-0 hidden bg-house lg:block">
            <picture>
              {/* Phones never show this, so they don't download it. */}
              <source media="(max-width: 1023.98px)" srcSet={NOTHING} />
              <SafeImage src={wide.src} alt="" className="absolute inset-0 size-full object-cover object-right-top" />
            </picture>
            <div aria-hidden="true" className="absolute inset-0 bg-house" style={{ opacity: wide.shade }} />
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="absolute inset-0 -z-10 bg-house">
      {/* Without wide artwork, a website shows the tall one on the right instead of stretching it. */}
      <div className={cn("absolute inset-0", wide ? "" : "lg:left-auto lg:w-[56%]")}>
        <picture>
          {wide && <source media="(min-width: 1024px)" srcSet={wide.src} />}
          <SafeImage src={art.src} alt="" className="absolute inset-0 size-full object-cover lg:object-right-top" />
        </picture>
        {!wide && <div aria-hidden="true" className="absolute inset-0 hidden bg-[linear-gradient(to_right,#090B0E,rgba(9,11,14,0)_50%)] lg:block" />}
      </div>
      {art.shade > 0 && <div aria-hidden="true" className={cn("absolute inset-0 bg-house", wide && "lg:hidden")} style={{ opacity: art.shade }} />}
      {wide && wide.shade > 0 && <div aria-hidden="true" className="absolute inset-0 hidden bg-house lg:block" style={{ opacity: wide.shade }} />}
    </div>
  )
}

/** The full-screen stage behind one title. Content scrolls if the phone is short. */
export function Stage({ art, wide, children, className }: { art: Art; wide?: boolean; children: ReactNode; className?: string }) {
  return (
    <div
      data-stage=""
      className={cn(
        "relative isolate flex min-h-dvh flex-col overflow-hidden text-[17px] leading-[1.35] text-white antialiased",
        className,
      )}
    >
      <StageArt art={art} wide={wide} />
      {children}
    </div>
  )
}

/** Long titles step down in size instead of pushing the buttons off screen. */
export function titleStyle(title: string, narrow: boolean): string {
  const longestWord = Math.max(...title.split(/\s+/).map((word) => word.length))
  if (title.length > 70 || longestWord > 16) return "text-[28px] leading-[1.08] lg:max-w-[12em] lg:text-[clamp(36px,3.8vw,54px)]"
  if (title.length > 40 || longestWord > 13) return cn("text-[36px] leading-[1.05] lg:max-w-[9em] lg:text-[clamp(42px,5vw,72px)]", narrow && "max-w-[280px]")
  return cn("text-[45px] leading-[1.02] lg:w-auto lg:max-w-[6.6em] lg:text-[clamp(46px,6.4vw,92px)] lg:leading-none", narrow && "w-[200px] min-w-min max-w-full")
}

export function StageTitle({ title, art }: { title: string; art: Art }) {
  return <h1 className={cn("break-words font-normal", titleStyle(title, art.kind === "tall"))}>{title}</h1>
}

export function Poster({ src, title, className }: { src: string | null; title: string; className?: string }) {
  const missing = (
    <div className="flex size-full items-center justify-center bg-house/60 p-4 text-center text-soft">No poster yet</div>
  )
  return (
    <div className={cn("relative min-h-[180px] flex-1", className)}>
      {/* Absolute, so the poster takes the free height and keeps its 2:3 shape. */}
      <div className="absolute left-1/2 top-0 aspect-[2/3] h-full max-h-[396px] -translate-x-1/2 shadow-poster">
        {src ? <SafeImage src={src} alt={`Poster: ${title}`} className="size-full object-cover" fallback={missing} /> : missing}
      </div>
    </div>
  )
}

/** Bottom controls. Over tall artwork they fade into black so text stays readable. */
export function StageFooter({ art, wide, children }: { art: Art; /** On the website, one row with 44px below it: over artwork, or on a color. */ wide?: "art" | "color"; children: ReactNode }) {
  return (
    <section
      className={cn(
        "relative mt-auto flex flex-col gap-[18px] px-gutter pb-[var(--safe-bottom)] [&>*]:w-full [&>*]:max-w-[520px]",
        art.kind === "tall" &&
          "before:absolute before:inset-x-0 before:-top-44 before:bottom-0 before:-z-10 before:bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_170px)]",
        wide && "lg:flex-row lg:flex-wrap lg:items-end lg:justify-between lg:gap-x-10 lg:gap-y-7 lg:pb-11",
        wide === "art" &&
          "lg:before:absolute lg:before:inset-x-0 lg:before:-top-[325px] lg:before:bottom-0 lg:before:-z-10 lg:before:bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_290px)]",
      )}
    >
      {children}
    </section>
  )
}
