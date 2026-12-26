"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"
import { focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Person } from "@/components/castd/person"
import { Wordmark } from "@/components/castd/wordmark"
import { PageLoader } from "@/components/page-loader"
import { isNative } from "@/lib/capacitor"
import { APP_STORE_URL, FIRST_SAVES } from "@/lib/config"
import { numberWord } from "@/lib/matches/words"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { CouchScene, LampScene, TentScene } from "./art"

const edge = "px-[clamp(24px,5vw,72px)]"
const pill = cn("flex h-[66px] items-center rounded-full px-[34px] text-[22px] font-medium", focusRing)
const onLight = "focus-visible:outline-house"

/** CW1. People who are signed in go straight to Now. */
export function LandingScreen() {
  const router = useRouter()
  // The iPhone app opens here too, so it waits instead of flashing this page.
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    const native = isNative()
    if (native) setChecking(true)
    const { auth } = createClient()
    // The app also has to open offline, so it trusts the session on the phone; the server checks it next.
    const signedIn = async (): Promise<boolean> => (native ? !!(await auth.getSession()).data.session : !!(await auth.getUser()).data.user)
    signedIn().catch(() => false).then((yes) => (yes ? router.replace("/now") : setChecking(false)))
  }, [router])

  if (checking) return <PageLoader />

  return (
    <div data-stage="" className="overflow-hidden bg-house text-[19px] leading-[1.4] text-white antialiased">
      <header className={cn("relative isolate flex min-h-[max(880px,52vw)] flex-col overflow-hidden bg-[#F7B267]", edge)}>
        {/* Phones show the part with the lighthouse, lowered so the headline stays on open sky. */}
        <LampScene className="absolute right-[-150px] top-[calc(var(--safe-top)+92px)] -z-10 h-full md:top-0 min-w-[calc(100%+150px)] md:right-0 md:min-w-full" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[420px] bg-[linear-gradient(to_bottom,rgba(17,34,56,0),rgba(17,34,56,0.94)_90px)] md:h-[330px] min-[1400px]:hidden" />
        <nav aria-label="Main" className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-7 pt-[max(28px,var(--safe-top))] text-house")}>
          <Wordmark size="lg" />
          <div className="flex gap-7 font-medium">
            <a href="#how" className={cn("h-12 rounded-sm leading-[48px]", focusRing, onLight)}>
              How it works
            </a>
            <Link href="/auth/login" className={cn("h-12 rounded-sm leading-[48px]", focusRing, onLight)}>
              Log in
            </Link>
          </div>
        </nav>
        <h1 className="mt-[clamp(10px,3vw,44px)] max-w-[8.2em] text-[clamp(54px,8.2vw,118px)] font-medium leading-[0.96] text-house">What are we watching?</h1>
        <div className="mt-auto flex max-w-[560px] flex-col gap-[26px] pb-14 pt-10">
          <p className="text-[clamp(21px,2vw,27px)] leading-[1.35]">
            Save what you’d watch. When your friends save the same thing, Castd brings you together and helps you pick the night.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/auth/signup" className={cn(pill, "bg-lamp text-house")}>
              Start with {numberWord(FIRST_SAVES).toLowerCase()} saves
            </Link>
            {APP_STORE_URL && !isNative() && (
              <a href={APP_STORE_URL} className={cn(pill, "border-[1.5px] border-white bg-house/40 px-[30px] text-[21px]")}>
                Get the iPhone app
              </a>
            )}
          </div>
        </div>
      </header>

      <main id="how" className={cn("mx-auto max-w-[1440px] py-24", edge)}>
        <h2 className="mb-12 max-w-[15em] text-balance text-[clamp(38px,4.6vw,66px)] font-normal leading-[1.04]">From “we should see that” to movie night</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-8 gap-y-14">
          <Step title="Save it" text="One title fills the screen. Keep it or move on." art={<TentScene className="size-full" />}>
            <div className="absolute bottom-6 left-6 flex h-[58px] items-center gap-2 rounded-full bg-lamp px-[30px] text-[20px] font-medium text-house">
              <Icon name="plus" />
              Save
            </div>
          </Step>
          <Step title="Match" text="Four friends saved it too. Everyone gets the same question: watch it together?" art={<LampScene className="absolute inset-y-0 right-[-96px] h-full w-[753px] max-w-none" />}>
            <div className="absolute bottom-6 left-5 flex">
              {["Maya", "Dev", "Tomas", "Jo"].map((name, i) => (
                <span key={name} className={cn("rounded-full ring-[3px] ring-house", i > 0 && "-ml-2.5")}>
                  <Person id={name} name={name} size={60} decorative />
                </span>
              ))}
            </div>
          </Step>
          <Step title="Go" text="Pick a time, plan a night in, or keep the same place in a series." art={<CouchScene className="size-full" />}>
            <div className="absolute inset-0 bg-house/60" />
            <div className="absolute bottom-4 left-6">
              <div className="text-[22px] leading-none">Tonight</div>
              <div className="text-[104px] font-light leading-[1.05] tracking-[-3px]">8:30</div>
            </div>
          </Step>
        </div>
      </main>

      <section className="bg-lamp pb-[calc(var(--safe-bottom)-20px)] text-house">
        <div className={cn("mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-7 py-[72px]", edge)}>
          <h2 className="max-w-[11em] text-[clamp(38px,4.6vw,66px)] font-medium leading-[1.02]">Tonight’s pick is already on someone’s list</h2>
          <Link href="/auth/signup" className={cn(pill, onLight, "bg-house text-white")}>
            Start saving
          </Link>
        </div>
      </section>
    </div>
  )
}

/** The picture is an example, so only the words are read out. */
function Step({ title, text, art, children }: { title: string; text: string; art: ReactNode; children: ReactNode }) {
  return (
    <article className="flex flex-col gap-5">
      <div aria-hidden="true" className="relative h-[460px] overflow-hidden">
        {art}
        {children}
      </div>
      <div>
        <h3 className="mb-1.5 text-[32px] font-medium leading-[1.15]">{title}</h3>
        <p className="max-w-[34ch] text-[20px] text-soft">{text}</p>
      </div>
    </article>
  )
}
