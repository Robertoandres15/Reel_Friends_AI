"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { Button } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { ErrorState, LoadingState, MessageState, useOnline } from "@/components/castd/states"
import { Wordmark } from "@/components/castd/wordmark"
import { LightStage, placeInBeam } from "@/components/matches/light-stage"
import { HOUSE_ART, SignedOutError } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import type { AcceptResponse, InvitePreview } from "@/lib/invites/types"
import { createClient } from "@/lib/supabase/client"
import { acceptInvite, getInvite, keepInvite } from "./api"

const isSignedIn = async () => !!(await createClient().auth.getSession()).data.session

/** /invite?code=… where a friend's link leads. Opens without an account. */
export function InviteScreen() {
  const code = useSearchParams().get("code") ?? ""
  const load = useCallback(() => Promise.all([getInvite(code), isSignedIn()]).then(([invite, member]) => ({ invite, member })), [code])
  const { state, reload } = useLoad(load)
  if (state.status === "ready" && state.data.invite) return <Invited code={code} invite={state.data.invite} member={state.data.member} />
  return (
    <Stage art={HOUSE_ART}>
      <Mark />
      {state.status === "loading" && <LoadingState label="Opening your invite" />}
      {state.status === "error" && <ErrorState onRetry={reload}>We couldn’t open this invite just now.</ErrorState>}
      {state.status === "ready" && <Unknown />}
    </Stage>
  )
}

const Mark = () => (
  <div className="px-6 pt-[calc(var(--safe-top)+7px)]">
    <Wordmark />
  </div>
)

const Unknown = () => (
  <MessageState
    title="This invite doesn’t work"
    action={
      <Button asChild look="lamp">
        <Link href="/">Go to Castd</Link>
      </Button>
    }
  >
    The link may be cut off. Ask your friend to send it again.
  </MessageState>
)

type Step = "ask" | "sending" | "failed" | "unknown" | AcceptResponse["outcome"]

function Invited({ code, invite, member: signedIn }: { code: string; invite: InvitePreview; member: boolean }) {
  const online = useOnline()
  const [step, setStep] = useState<Step>("ask")
  const [member, setMember] = useState(signedIn)
  const heading = useRef<HTMLHeadingElement>(null)
  const { name } = invite.from
  const done = step === "friends" || step === "already" || step === "requested" || step === "own"

  // The button that was pressed goes away, so hand the keyboard to the result.
  useEffect(() => {
    if (done) heading.current?.focus()
  }, [done])

  const accept = async () => {
    setStep("sending")
    try {
      setStep((await acceptInvite(code))?.outcome ?? "unknown")
    } catch (error) {
      if (error instanceof SignedOutError) setMember(false)
      setStep("failed")
    }
  }

  if (step === "unknown") {
    return (
      <Stage art={HOUSE_ART}>
        <Mark />
        <Unknown />
      </Stage>
    )
  }

  const words = {
    friends: [`You and ${name} are friends`, "When you both save the same title, you get the match."],
    already: [`You and ${name} are friends`, "You were already. When you both save the same title, you get the match."],
    requested: [`We asked ${name}`, `This link was already used, so ${name} needs to say yes first.`],
    own: ["This is your own link", "Send it to a friend. It works for one person."],
  }
  const [title, text] = done
    ? words[step]
    : [`${name} wants to watch something with you`, "Save what you’d watch on Castd. When you both save the same title, you get the match."]

  return (
    <LightStage
      art={HOUSE_ART}
      headline={step === "friends" || step === "already" ? "Good company" : step === "requested" ? "Almost there" : "Someone left a light on"}
      nav={() => <Mark />}
      faces={
        <div className="absolute" style={placeInBeam(0)}>
          <Person id={code} name={name} photo={invite.from.photo} size={52} ring="black" decorative />
        </div>
      }
    >
      <h2 ref={heading} tabIndex={-1} className="line-clamp-3 break-words text-[32px] leading-[1.1] outline-none">
        {title}
      </h2>
      <p className="text-[18px] leading-[1.38]">{text}</p>
      <div className="flex flex-col gap-1">
        <p role="status" className="pb-1 text-[16px] font-medium empty:hidden">
          {step === "failed" ? (member ? "That didn’t go through. Try again." : "Sign in first, then we’ll finish this.") : !invite.open && !done ? `This link was used before, so ${name} will be asked first.` : ""}
        </p>
        {done ? (
          <Button asChild look="lamp" className="h-[66px] text-[23px]">
            <Link href={step === "requested" ? "/now" : "/matches"}>{step === "requested" ? "Save something" : "See your matches"}</Link>
          </Button>
        ) : member ? (
          <Button look="lamp" className="h-[66px] min-w-0 text-[23px]" disabled={!online || step === "sending"} onClick={accept}>
            <span className="truncate">Join {name}</span>
          </Button>
        ) : (
          <>
            <Button asChild look="lamp" className="h-[66px] text-[23px]">
              <Link href="/auth/signup" onClick={() => keepInvite(code)}>
                Make an account
              </Link>
            </Button>
            <Button asChild look="plain" size="sm" className="h-[46px]">
              <Link href="/auth/login" onClick={() => keepInvite(code)}>
                I already have one
              </Link>
            </Button>
          </>
        )}
      </div>
    </LightStage>
  )
}
