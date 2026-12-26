"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { SmallPoster } from "@/components/castd/small-poster"
import { MessageState } from "@/components/castd/states"
import { titleHref } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { SafetySheet } from "@/components/safety/safety-sheet"
import { loadFriend, type PublicList } from "@/lib/account/load"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { AccountPage, AccountWaiting, Column, RowLink, Section, useMe } from "./page-parts"
import { PersonHeader, nameOf } from "./person-header"

const SHOWN = 12

export function FriendScreen() {
  const router = useRouter()
  const [safety, setSafety] = useState(false)
  const id = useSearchParams().get("id") ?? ""
  const { data: me } = useMe()
  const { state, reload } = useLoad(useCallback(() => loadFriend(createClient(), id), [id]))

  if (state.status === "error" && state.missing)
    return (
      <AccountPage me={me}>
        <MessageState
          title="Not on your friends list"
          action={
            <Button asChild look="lamp">
              <Link href="/friends">See your friends</Link>
            </Button>
          }
        >
          This profile doesn’t exist, or you’re not friends yet.
        </MessageState>
      </AccountPage>
    )
  if (state.status !== "ready") return <AccountWaiting me={me} state={state} label="Opening their profile" onRetry={reload} />

  const { person, lists } = state.data
  const recommended = lists.find((list) => list.type === "recommendations")
  const wishlist = lists.find((list) => list.type === "wishlist")
  return (
    <AccountPage me={me}>
      <Column className="pt-7">
        <PersonHeader person={person} />
        {!recommended?.items.length && !wishlist?.items.length && (
          <p className="border-t border-line pt-5 text-[18px] text-soft">{nameOf(person)} hasn’t shared any titles yet.</p>
        )}
        {!!recommended?.items.length && (
          <Section title="Recommends" count={recommended.items.length}>
            <ul>
              {recommended.items.map((item) => (
                <Recommended key={item.itemId} item={item} />
              ))}
            </ul>
          </Section>
        )}
        {!!wishlist?.items.length && (
          <Section title="Wants to watch" count={wishlist.items.length}>
            <ul className="grid grid-cols-4 gap-2 pb-4">
              {wishlist.items.slice(0, SHOWN).map((item) => (
                <li key={item.itemId}>
                  <Link href={titleHref(item)} aria-label={item.title} className={cn("block", focusRing)}>
                    <SmallPoster path={item.posterPath} title={item.title} className="aspect-[2/3] w-full" />
                  </Link>
                </li>
              ))}
            </ul>
            <RowLink href={`/lists/detail?id=${wishlist.id}`} note={wishlist.items.length > SHOWN ? `${wishlist.items.length - SHOWN} more` : undefined}>
              Open {wishlist.name}
            </RowLink>
          </Section>
        )}
        <div className="mt-auto pt-8">
          <Button asChild size="sm" className="w-full">
            <Link href="/friends">All friends</Link>
          </Button>
          <Button look="plain" size="sm" className="mt-1 w-full" onClick={() => setSafety(true)}>
            Report or block
          </Button>
        </div>
      </Column>
      {safety && (
        <SafetySheet
          person={{ id: person.id, name: nameOf(person) }}
          subject={{ kind: "person", id: person.id }}
          onBlocked={() => router.replace("/friends")}
          onClose={() => setSafety(false)}
        />
      )}
    </AccountPage>
  )
}

function Recommended({ item }: { item: PublicList["items"][number] }) {
  const facts = [item.releaseDate?.slice(0, 4), item.rating ? `${item.rating.toFixed(1)} out of 10` : null].filter(Boolean).join(", ")
  return (
    <li>
      <Link href={titleHref(item)} className={cn("flex gap-4 border-t border-line py-4", focusRing)}>
        <SmallPoster path={item.posterPath} title={item.title} className="h-[108px] w-[72px] flex-none" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-[20px] leading-[1.2]">{item.title}</span>
          {facts && <span className="block pt-0.5 text-[16px] text-soft">{facts}</span>}
          {item.note ? (
            <span className="line-clamp-3 break-words pt-1.5 text-[17px] leading-[1.35]">“{item.note}”</span>
          ) : (
            item.overview && <span className="line-clamp-2 pt-1.5 text-[16px] leading-[1.35] text-soft">{item.overview}</span>
          )}
        </span>
      </Link>
    </li>
  )
}
