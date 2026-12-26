"use client"

import { useEffect, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import { call } from "@/components/now/api"
import type { Found, PeopleResponse } from "@/lib/start/types"
import { cn } from "@/lib/utils"

const WAIT = 300
export const answerRequest = (friendshipId: string) => call("/api/friends/respond", "POST", { friendshipId, action: "accept" })

/** Finds someone who already has an account. */
export function FindSheet({ onClose, onFriend }: { onClose: () => void; /** Someone's request was accepted here. */ onFriend?: () => void }) {
  const online = useOnline()
  const [query, setQuery] = useState("")
  const [answer, setAnswer] = useState<{ query: string; people: Found[] | null } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const wanted = query.trim()
  const ready = wanted.length >= 2

  useEffect(() => {
    if (!ready) return
    let current = true
    const timer = window.setTimeout(() => {
      call<PeopleResponse>(`/api/people?q=${encodeURIComponent(wanted)}`).then(
        ({ people }) => current && setAnswer({ query: wanted, people }),
        () => current && setAnswer({ query: wanted, people: null }),
      )
    }, WAIT)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [ready, wanted])

  const add = async (person: Found) => {
    setFailed(null)
    const mark = (status: Found["status"]) =>
      setAnswer((now) => now && { ...now, people: now.people?.map((each) => (each.id === person.id ? { ...each, status } : each)) ?? null })
    mark(person.requestId ? "friends" : "sent")
    try {
      if (person.requestId) {
        await answerRequest(person.requestId)
        onFriend?.()
      } else await call("/api/friends/request", "POST", { friendId: person.id })
    } catch {
      mark(person.status)
      setFailed(`That didn’t go through for ${person.name}. Try again.`)
    }
  }

  const people = ready && answer ? answer.people : []
  const message = !ready ? "" : !answer || answer.query !== wanted ? "Looking" : !people ? "Couldn’t search just now." : people.length === 0 ? `Nobody called “${wanted}” yet.` : ""

  return (
    <Sheet title="Find a friend" onClose={onClose}>
      <label className="text-[16px] text-soft">
        Name or username
        <input
          type="search"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          maxLength={60}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={cn("mt-1.5 block h-12 w-full appearance-none rounded-xl border-[1.5px] border-rule bg-house px-4 text-[18px] text-white", focusRing, "focus-visible:outline-offset-0")}
        />
      </label>
      <div className="-mx-1 min-h-[180px] overflow-y-auto px-1">
        <ul>
          {(people ?? []).map((person) => (
            <li key={person.id} className="flex min-h-[64px] items-center gap-3 border-t border-line py-2">
              <Person {...person} size={40} decorative />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[18px]">{person.name}</div>
                {person.username && person.username !== person.name && <div className="truncate text-[15px] text-soft">{person.username}</div>}
              </div>
              {person.status === "none" || person.status === "received" ? (
                <Button size="sm" className="flex-none px-5" disabled={!online} aria-label={`${person.requestId ? "Accept" : "Add"} ${person.name}`} onClick={() => add(person)}>
                  {person.requestId ? "Accept" : "Add"}
                </Button>
              ) : (
                <span className="flex-none text-[16px] text-soft">{person.status === "friends" ? "Friends" : "Asked"}</span>
              )}
            </li>
          ))}
        </ul>
        <p role="status" className="py-2 text-[17px] text-soft empty:hidden">
          {failed ?? message}
        </p>
      </div>
      <Button look="plain" size="sm" className="flex-none" onClick={onClose}>
        Done
      </Button>
    </Sheet>
  )
}
