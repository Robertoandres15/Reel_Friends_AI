import type { ReactNode } from "react"
import { Poster, StageArt } from "@/components/castd/artwork"
import { OfflineNotice } from "@/components/castd/states"
import type { Art } from "@/lib/now/types"
import { cn } from "@/lib/utils"
import { Band, BeamLight } from "./beam"

type Props = {
  art: Art
  /** For the poster, when there is no tall artwork. */
  title?: string
  nav: (ink: boolean) => ReactNode
  headline: string
  /** What stands in the beam. Placed on the 393x852 design. */
  faces: ReactNode
  /** The text and buttons at the bottom. */
  children: ReactNode
}

/** The match screen's lamp, held still: Matches before the first one (C7), and invites. */
export function LightStage({ art, title, nav, headline, faces, children }: Props) {
  const ink = art.kind === "tall" && art.ink
  return (
    <div data-stage="" className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-house text-[17px] leading-[1.35] text-white antialiased">
      <StageArt art={ink ? { ...art, shade: 0 } : art} />
      <Band>
        <BeamLight />
      </Band>
      <div className={cn("relative z-10", ink && "text-house lg:text-white")}>
        {nav(ink)}
        <OfflineNotice />
      </div>
      <Band>
        <h1 className={cn("absolute inset-x-gutter top-[112px] max-w-[345px] whitespace-pre-line text-[58px] font-medium leading-[0.98] short:top-[142px] short:text-[42px]", ink ? "text-house lg:text-white" : "text-white")}>
          {headline}
        </h1>
      </Band>
      <Band className="z-10 lg:left-[calc(var(--gutter)-24px)]">{faces}</Band>
      {/* In the flow, so a long message pushes down instead of over the faces. */}
      <div className="h-[calc(var(--safe-top)+240px)] flex-none short:h-[calc(var(--safe-top)+206px)] lg:h-[299px] lg:short:h-[265px]" />
      <div className="flex min-h-0 flex-1 flex-col px-gutter pb-4 pt-1 short:hidden">
        {art.kind === "poster" && art.src && <Poster src={art.src} title={title ?? ""} className="min-h-0" />}
      </div>
      {/* The fade starts above the text, however long it is. isolate keeps it over the beam. */}
      <section
        className={cn(
          "relative isolate mt-auto flex flex-col gap-3.5 px-gutter pb-[var(--safe-bottom)] [&>*]:w-full [&>*]:max-w-[520px]",
          art.kind === "tall" && "before:absolute before:inset-x-0 before:-top-[132px] before:bottom-0 before:-z-10 before:bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_150px)]",
        )}
      >
        {children}
      </section>
    </div>
  )
}

/** One place in the beam. They step down as the light narrows. */
export const placeInBeam = (slot: number) => ({ left: 21 + 62 * slot, top: 268 + 8 * slot })
