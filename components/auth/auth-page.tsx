import type { ReactNode } from "react"
import { Stage } from "@/components/castd/artwork"
import { OfflineNotice } from "@/components/castd/states"
import { Wordmark } from "@/components/castd/wordmark"
import { HOUSE_ART } from "@/components/now/house"

/** The plain dark stage behind every sign-in screen. */
export function AuthPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <Stage art={HOUSE_ART}>
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-6 pb-[var(--safe-bottom)] pt-[calc(var(--safe-top)+7px)]">
        <Wordmark />
        <h1 className="pt-[26px] text-[44px] font-medium leading-[1.02] short:text-[36px]">{title}</h1>
        {intro && <p className="pt-3 text-[18px] leading-[1.4] text-soft">{intro}</p>}
        <div className="-mx-6">
          <OfflineNotice />
        </div>
        {children}
      </main>
    </Stage>
  )
}

export const AuthError = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="break-words text-[17px] font-medium empty:hidden">
    {children}
  </p>
)

export const authForm = "flex flex-1 flex-col gap-4 pt-6"
/** The main button and the way out sit at the bottom, in reach of a thumb. */
export const authActions = "mt-auto flex flex-col gap-2 pt-6 md:mt-0"
