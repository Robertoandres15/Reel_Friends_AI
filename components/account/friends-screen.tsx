"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Field } from "@/components/castd/field"
import { Person } from "@/components/castd/person"
import { useOnline } from "@/components/castd/states"
import { useInvite } from "@/components/invites/use-invite"
import { call } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { SafetySheet } from "@/components/safety/safety-sheet"
import type { PersonRow } from "@/lib/account/load"
import { cn } from "@/lib/utils"
import { AccountPage, AccountWaiting, Column, Heading, Section, useMe } from "./page-parts"
import { nameOf } from "./person-header"

type Friendship = { id: string; friend: PersonRow }
type Request = { id: string; user: PersonRow }
type Found = PersonRow & { friendship_status: "none" | "friends" | "pending_sent" | "pending_received" }

const WAIT = 300

async function loadFriends() {
  const [{ friends }, { requests }] = await Promise.all([
    call<{ friends: Friendship[] }>("/api/friends/list?type=friends"),
    call<{ requests: Request[] }>("/api/friends/list?type=pending"),
  ])
  return { friends: friends.filter(({ friend }) => friend), requests: requests.filter(({ user }) => user) }
}

export function FriendsScreen() {
  const { data: me, refresh } = useMe()
  const { state, reload } = useLoad(loadFriends)
  if (state.status !== "ready") return <AccountWaiting me={me} state={state} label="Finding your friends" onRetry={reload} />
  return (
    <AccountPage me={me}>
      <Friends start={state.data} onAnswered={refresh} />
    </AccountPage>
  )
}

function Friends({ start, onAnswered }: { start: Awaited<ReturnType<typeof loadFriends>>; onAnswered: () => void }) {
  const online = useOnline()
  const { invite, busy: inviting, note, sheet } = useInvite()
  const [{ friends, requests }, setPeople] = useState(start)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const search = useSearch()
  const [declined, setDeclined] = useState<PersonRow | null>(null)
  const [safety, setSafety] = useState(false)

  const answer = async (request: Request, action: "accept" | "decline") => {
    setProblem(null)
    setDeclined(null)
    setBusy(request.id)
    try {
      await call("/api/friends/respond", "POST", { friendshipId: request.id, action })
      setPeople((now) => ({
        requests: now.requests.filter(({ id }) => id !== request.id),
        friends: action === "accept" ? [{ id: request.id, friend: request.user }, ...now.friends] : now.friends,
      }))
      if (action === "decline") setDeclined(request.user)
      search.mark(request.user.id, action === "accept" ? "friends" : "none")
      onAnswered()
    } catch {
      setProblem(`That didn’t go through for ${nameOf(request.user)}. Try again.`)
    } finally {
      setBusy(null)
    }
  }

  const add = async (person: Found) => {
    setProblem(null)
    setBusy(person.id)
    try {
      await call("/api/friends/request", "POST", { friendId: person.id })
      search.mark(person.id, "pending_sent")
    } catch {
      setProblem(`That didn’t go through for ${nameOf(person)}. Try again.`)
    } finally {
      setBusy(null)
    }
  }

  const button = (person: Found) => {
    const request = requests.find(({ user }) => user.id === person.id)
    if (person.friendship_status === "pending_received" && request)
      return (
        <Button size="sm" className="flex-none px-5" disabled={!online || busy !== null} aria-label={`Accept ${nameOf(person)}`} onClick={() => answer(request, "accept")}>
          Accept
        </Button>
      )
    if (person.friendship_status !== "none")
      return <span className="flex-none text-[16px] text-soft">{{ friends: "Friends", pending_sent: "Asked", pending_received: "Asked you" }[person.friendship_status]}</span>
    return (
      <Button size="sm" className="flex-none px-5" disabled={!online || busy !== null} aria-label={`Add ${nameOf(person)}`} onClick={() => add(person)}>
        Add
      </Button>
    )
  }

  return (
    <Column>
      <Heading title="Friends" back={{ href: "/profile", label: "Back to your profile" }} />
      <form role="search" onSubmit={(event) => event.preventDefault()} className="pb-2">
        <Field
          label="Find someone by name, username or phone"
          type="search"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={60}
          value={search.query}
          onChange={(event) => search.setQuery(event.target.value)}
        />
      </form>
      <p role="alert" className="py-2 text-[17px] font-medium empty:hidden">
        {problem}
      </p>
      {declined && (
        <div role="status" className="flex items-center gap-2 text-[17px] font-medium">
          <span className="min-w-0 truncate">Declined {nameOf(declined)}.</span>
          <Button look="plain" size="sm" className="flex-none px-2.5" onClick={() => setSafety(true)}>
            Report or block
          </Button>
        </div>
      )}
      {search.ready ? (
        <div className="flex-1 pt-3">
          <ul>
            {search.people.map((person) => (
              <PersonRowItem key={person.id} person={person}>
                {button(person)}
              </PersonRowItem>
            ))}
          </ul>
          <p role="status" className="py-2 text-[17px] text-soft empty:hidden">
            {search.message}
          </p>
        </div>
      ) : (
        <div className="flex-1 pt-6">
          {requests.length > 0 && (
            <Section title="Wants to be friends" count={requests.length}>
              <ul>
                {requests.map((request) => (
                  <PersonRowItem key={request.id} person={request.user}>
                    <div className="flex flex-none gap-1">
                      <Button size="sm" look="plain" className="px-2.5" disabled={!online || busy !== null} aria-label={`Decline ${nameOf(request.user)}`} onClick={() => answer(request, "decline")}>
                        Decline
                      </Button>
                      <Button size="sm" className="px-5" disabled={!online || busy !== null} aria-label={`Accept ${nameOf(request.user)}`} onClick={() => answer(request, "accept")}>
                        Accept
                      </Button>
                    </div>
                  </PersonRowItem>
                ))}
              </ul>
            </Section>
          )}
          <Section title={friends.length ? "Your friends" : "No friends here yet"} count={friends.length}>
            {friends.length === 0 && <p className="text-[18px] text-soft">Matches start with one friend. Look for someone above, or text an invite.</p>}
            <ul>
              {friends.map(({ id, friend }) => (
                <PersonRowItem key={id} person={friend} href={`/friends/profile?id=${friend.id}`} />
              ))}
            </ul>
          </Section>
        </div>
      )}
      <div className="sticky bottom-0 -mx-6 mt-6 bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_24px)] px-6 pb-[calc(var(--safe-bottom)+8px)] pt-7 [margin-bottom:calc(-1*(var(--safe-bottom)+8px))]">
        <p role="status" className="pb-2 text-center text-[16px] font-medium empty:hidden">
          {note}
        </p>
        <Button look="lamp" className="w-full" disabled={inviting || !online} onClick={invite}>
          Text an invite
        </Button>
      </div>
      {sheet}
      {declined && safety && (
        <SafetySheet
          person={{ id: declined.id, name: nameOf(declined) }}
          subject={{ kind: "person", id: declined.id }}
          onBlocked={() => {
            setSafety(false)
            setDeclined(null)
          }}
          onClose={() => setSafety(false)}
        />
      )}
    </Column>
  )
}

function PersonRowItem({ person, href, children }: { person: PersonRow; href?: string; children?: React.ReactNode }) {
  const name = nameOf(person)
  const inside = (
    <>
      <Person id={person.id} name={name} photo={person.avatar_url} size={44} decorative />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[19px]">{name}</span>
        {person.username && person.username !== name && <span className="block truncate text-[16px] text-soft">@{person.username}</span>}
      </span>
    </>
  )
  const line = "flex min-h-[68px] items-center gap-3 border-t border-line py-2"
  return <li className={href ? undefined : line}>{href ? <Link href={href} className={cn(line, focusRing)}>{inside}</Link> : <>{inside}{children}</>}</li>
}

/** Looks as you type, after a short pause. */
function useSearch() {
  const [query, setQuery] = useState("")
  const [answer, setAnswer] = useState<{ wanted: string; people: Found[] | null }>({ wanted: "", people: [] })
  const wanted = query.trim()
  const ready = wanted.length >= 2

  useEffect(() => {
    if (!ready) return
    let current = true
    const timer = window.setTimeout(() => {
      call<{ users: Found[] }>(`/api/friends/search?q=${encodeURIComponent(wanted)}`).then(
        ({ users }) => current && setAnswer({ wanted, people: users }),
        () => current && setAnswer({ wanted, people: null }),
      )
    }, WAIT)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [ready, wanted])

  const mark = useCallback(
    (id: string, status: Found["friendship_status"]) =>
      setAnswer((now) => ({ ...now, people: now.people?.map((each) => (each.id === id ? { ...each, friendship_status: status } : each)) ?? null })),
    [],
  )
  const message = answer.wanted !== wanted ? "Looking" : !answer.people ? "Couldn’t search just now." : answer.people.length === 0 ? `Nobody called “${wanted}” yet.` : ""
  return { query, setQuery, ready, people: answer.people ?? [], message, mark }
}
