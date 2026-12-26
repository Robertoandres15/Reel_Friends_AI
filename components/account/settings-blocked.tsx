"use client"

import { useState } from "react"
import { Button } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { ErrorState, LoadingState, useOnline } from "@/components/castd/states"
import { call } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import type { Friend } from "@/lib/now/types"
import type { BlockedResponse } from "@/lib/safety/types"

const load = () => call<BlockedResponse>("/api/safety/block")

export function BlockedPeople() {
  const { state, reload } = useLoad(load)
  if (state.status === "loading") return <LoadingState label="Opening your blocked list" />
  if (state.status === "error") return <ErrorState onRetry={reload} />
  return <People start={state.data.people} />
}

function People({ start }: { start: Friend[] }) {
  const online = useOnline()
  const [people, setPeople] = useState(start)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")

  const unblock = async (person: Friend) => {
    setBusy(true)
    setNote("")
    try {
      await call("/api/safety/block", "DELETE", { person: person.id })
      setPeople((now) => now.filter(({ id }) => id !== person.id))
      setNote(`${person.name} is unblocked. You’re not friends until one of you asks again.`)
    } catch {
      setNote(`That didn’t go through for ${person.name}. Try again.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="pb-5 text-[18px] leading-[1.4] text-soft">
        {people.length ? "You don’t see each other’s lists, comments or matches." : "You haven’t blocked anyone. You can block someone from their profile, a list or a comment."}
      </p>
      <ul>
        {people.map((person) => (
          <li key={person.id} className="flex min-h-[68px] items-center gap-3 border-t border-line py-2">
            <Person {...person} size={44} decorative />
            <span className="min-w-0 flex-1 truncate text-[19px]">{person.name}</span>
            <Button size="sm" className="flex-none px-5" disabled={busy || !online} aria-label={`Unblock ${person.name}`} onClick={() => unblock(person)}>
              Unblock
            </Button>
          </li>
        ))}
      </ul>
      <p role="status" className="pt-3 text-[17px] font-medium empty:hidden">
        {note}
      </p>
    </>
  )
}
