import type { ReactNode } from "react"
import { Stage } from "@/components/castd/artwork"
import { TopButtons } from "@/components/castd/top-buttons"
import { HOUSE_ART } from "@/components/now/house"
import { cn } from "@/lib/utils"

const words = cn(
  "flex flex-col gap-8 text-[18px] leading-[1.5] text-soft",
  "[&_h2]:pb-2 [&_h2]:text-[22px] [&_h2]:font-medium [&_h2]:leading-tight [&_h2]:text-white [&_h3]:pt-2 [&_h3]:font-medium [&_h3]:text-white",
  "[&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:py-2 [&_ul]:pl-5 [&_strong]:font-medium [&_strong]:text-white",
  "[&_a]:rounded-sm [&_a]:text-white [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline [&_a:focus-visible]:outline-[3px] [&_a:focus-visible]:outline-white",
)

/** Long reading pages. The wording is the owner's; only the look is ours. */
export function LegalPage({ title, dates, children }: { title: string; dates: string[]; children: ReactNode }) {
  return (
    <Stage art={HOUSE_ART}>
      <TopButtons />
      <main className="mx-auto w-full max-w-[660px] px-6 pb-[calc(var(--safe-bottom)+16px)] pt-4">
        <h1 className="text-[44px] font-medium leading-[1.02]">{title}</h1>
        <p className="pb-8 pt-3 text-[16px] text-soft">
          {dates.map((date) => (
            <span key={date} className="block">
              {date}
            </span>
          ))}
        </p>
        <div className={words}>{children}</div>
        <p className="mt-10 border-t border-line pt-5 text-[15px] text-soft">© 2026 Witty Stickers LLC. All rights reserved</p>
      </main>
    </Stage>
  )
}
