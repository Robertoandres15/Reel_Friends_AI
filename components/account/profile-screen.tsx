"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import { useCallback } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { SmallPoster } from "@/components/castd/small-poster"
import { useLoad } from "@/components/now/use-now"
import { loadProfile, type PublicList } from "@/lib/account/load"
import { plural } from "@/lib/now/format"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { AccountPage, AccountWaiting, Column, RowLink, Section, useMe } from "./page-parts"
import { PersonHeader } from "./person-header"

export function ProfileScreen() {
  const router = useRouter()
  const { data: me } = useMe()
  const load = useCallback(async () => {
    const profile = await loadProfile(createClient())
    if (profile) return profile
    router.replace("/onboarding")
    return new Promise<never>(() => {})
  }, [router])
  const { state, reload } = useLoad(load)
  if (state.status !== "ready") return <AccountWaiting me={me} state={state} label="Opening your profile" onRetry={reload} />

  const { person, friends, lists, listCount } = state.data
  return (
    <AccountPage me={me}>
      <Column className="pt-7">
        <PersonHeader person={person} />
        <nav aria-label="Your account" className="border-b border-line">
          <RowLink href="/friends" note={me?.requests ? plural(me.requests, "request", "requests") : friends}>
            Friends
          </RowLink>
          <RowLink href="/notifications" note={me?.unread ? `${me.unread} new` : undefined}>
            Notifications
          </RowLink>
          <RowLink href="/lists" note={listCount}>
            Lists
          </RowLink>
          <RowLink href="/settings">Settings</RowLink>
        </nav>
        <Section title="What friends see" className="pt-9">
          {lists.length === 0 ? (
            <>
              <p className="pb-4 text-[18px] text-soft">No public lists yet.</p>
              <Button asChild size="sm" className="w-max px-6">
                <Link href="/lists">Make a list</Link>
              </Button>
            </>
          ) : (
            <ul>
              {lists.map((list) => (
                <ListRow key={list.id} list={list} />
              ))}
            </ul>
          )}
        </Section>
      </Column>
    </AccountPage>
  )
}

function ListRow({ list }: { list: PublicList }) {
  return (
    <li>
      <Link href={`/lists/detail?id=${list.id}`} className={cn("flex items-center gap-3 border-t border-line py-3", focusRing)}>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-[19px] leading-[1.25]">{list.name}</span>
          <span className="block pt-0.5 text-[16px] text-soft">{plural(list.items.length, "title", "titles")}</span>
        </span>
        <span aria-hidden="true" className="flex flex-none gap-1">
          {list.items.slice(0, 3).map((item) => (
            <SmallPoster key={item.itemId} path={item.posterPath} title={item.title} className="h-[66px] w-[44px]" />
          ))}
        </span>
        <Icon name="next" size={18} />
      </Link>
    </li>
  )
}
