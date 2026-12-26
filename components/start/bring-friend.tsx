"use client"

import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/castd/button"
import { SafeImage } from "@/components/castd/safe-image"
import { OfflineNotice, useOnline } from "@/components/castd/states"
import { answerRequest, FindSheet } from "@/components/invites/find-sheet"
import { useInvite } from "@/components/invites/use-invite"
import { FIRST_SAVES } from "@/lib/config"
import { numberWord } from "@/lib/matches/words"
import type { Friend, Title } from "@/lib/now/types"
import type { StartResponse } from "@/lib/start/types"

type Props = { saved: Title[]; requests: StartResponse["requests"]; friends: Friend[] }

/** C6. The row above the button is someone who asked me, then a friend I already have, then search. */
export function BringFriend({ saved, requests, friends }: Props) {
  const online = useOnline()
  const { invite, busy, note, sheet } = useInvite()
  const [finding, setFinding] = useState(false)
  const [answered, setAnswered] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const request = requests.find(({ id }) => !answered.includes(id))
  const friend = [...requests].reverse().find(({ id }) => answered.includes(id))?.person ?? friends[0]

  const accept = async (id: string) => {
    setFailed(false)
    setAnswered((now) => [...now, id])
    try {
      await answerRequest(id)
    } catch {
      setAnswered((now) => now.filter((each) => each !== id))
      setFailed(true)
    }
  }

  return (
    <div data-stage="" className="relative flex min-h-dvh flex-col bg-house text-[17px] leading-[1.35] text-white antialiased">
      <ul aria-label="What you saved" className="grid grid-cols-4 gap-[3px] sm:grid-cols-8 short:grid-cols-8">
        {saved.slice(0, FIRST_SAVES).map((title) => (
          <li key={title.key} className="aspect-[96/145] bg-panel">
            {title.posterPath ? (
              <SafeImage src={`https://image.tmdb.org/t/p/w342${title.posterPath}`} alt={title.title} className="size-full object-cover" fallback={<Missing title={title.title} />} />
            ) : (
              <Missing title={title.title} />
            )}
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[60px] bg-[linear-gradient(to_bottom,rgba(9,11,14,0.7),rgba(9,11,14,0))]" />
      <OfflineNotice />
      <section className="flex w-full max-w-[568px] flex-1 flex-col gap-4 px-6 pb-[var(--safe-bottom)] pt-[33px] short:pt-6">
        <h1 className="text-[50px] font-medium leading-none short:text-[40px]">{numberWord(FIRST_SAVES)} saved. Who’s watching with you?</h1>
        <p className="text-[19px] leading-[1.4] text-soft">When a friend saves one of these too, you both get the match.</p>
        <div className="mt-auto flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3 pb-3.5">
            <div className="min-w-0 text-[18px] leading-[1.3]">
              <b className="block truncate font-semibold">{request?.person.name ?? friend?.name ?? "Already on Castd?"}</b>
              <span className="text-[16px] text-soft">
                {failed ? "That didn’t go through. Try again." : request ? "Wants to be friends" : friend ? "You’re friends on Castd" : "Look for a friend by name"}
              </span>
            </div>
            {request ? (
              <Button size="sm" className="px-[22px]" disabled={!online} aria-label={`Accept ${request.person.name}`} onClick={() => accept(request.id)}>
                Accept
              </Button>
            ) : (
              <Button size="sm" className="px-[22px]" onClick={() => setFinding(true)}>
                {friend ? "Find more" : "Find"}
              </Button>
            )}
          </div>
          <p role="status" className="pb-1 text-center text-[16px] font-medium empty:hidden">
            {note}
          </p>
          <Button look="lamp" className="h-[66px] text-[23px]" disabled={busy || !online} onClick={invite}>
            Text an invite
          </Button>
          <Button asChild look="plain" size="sm" className="h-[46px]">
            <Link href="/now">Keep saving for now</Link>
          </Button>
        </div>
      </section>
      {sheet}
      {finding && <FindSheet onClose={() => setFinding(false)} />}
    </div>
  )
}

const Missing = ({ title }: { title: string }) => <div className="flex size-full items-center justify-center overflow-hidden p-1 text-center text-[13px] leading-tight text-soft">{title}</div>
