"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/castd/button"
import { useOnline } from "@/components/castd/states"
import { type Notification, NotificationItem } from "@/components/notification-item"
import { call } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { disablePushNotifications, enablePushNotifications, isPushNotificationEnabled } from "@/lib/push-notifications"
import { AccountPage, AccountWaiting, Column, Heading, SwitchRow, useMe } from "./page-parts"

type Answer = { notifications: Notification[]; hasMore: boolean }
const getPage = (page: number) => call<Answer>(`/api/notifications?page=${page}&limit=20`)
const first = () => getPage(1)

export function NotificationsScreen() {
  const { data: me } = useMe()
  const { state, reload } = useLoad(first)
  if (state.status !== "ready") return <AccountWaiting me={me} state={state} label="Opening notifications" onRetry={reload} />
  return (
    <AccountPage me={me}>
      <Notifications start={state.data} />
    </AccountPage>
  )
}

function Notifications({ start }: { start: Answer }) {
  const online = useOnline()
  const [items, setItems] = useState(start.notifications)
  const [more, setMore] = useState(start.hasMore)
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setProblem(null)
    try {
      await work()
    } catch {
      setProblem("That didn’t go through. Try again.")
    } finally {
      setBusy(false)
    }
  }
  const markAll = () =>
    run(async () => {
      await call("/api/notifications/mark-all-read", "POST")
      setItems((now) => now.map((each) => ({ ...each, read: true })))
    })
  const loadMore = () =>
    run(async () => {
      const next = await getPage(page + 1)
      // Something new may have pushed an old one onto this page.
      setItems((now) => [...now, ...next.notifications.filter(({ id }) => !now.some((each) => each.id === id))])
      setMore(next.hasMore)
      setPage(page + 1)
    })

  return (
    <Column>
      <Heading title="Notifications" back={{ href: "/profile", label: "Back to your profile" }} />
      <PushSwitch />
      {items.some(({ read }) => !read) && (
        <Button size="sm" className="my-5 w-max px-6" disabled={busy || !online} onClick={markAll}>
          Mark all as read
        </Button>
      )}
      <p role="alert" className="pb-3 text-[17px] font-medium empty:hidden">
        {problem}
      </p>
      {items.length === 0 ? (
        <div className="pt-6">
          <h2 className="text-[30px] font-medium leading-[1.1]">Nothing yet</h2>
          <p className="pt-2 text-[18px] text-soft">Matches, friend requests and comments on your lists show up here.</p>
        </div>
      ) : (
        <ul>
          {items.map((item) => (
            <NotificationItem key={item.id} notification={item} onRead={(id) => setItems((now) => now.map((each) => (each.id === id ? { ...each, read: true } : each)))} />
          ))}
        </ul>
      )}
      {more && (
        <Button className="mt-4 w-full" disabled={busy || !online} onClick={loadMore}>
          {busy ? "Loading" : "Show older"}
        </Button>
      )}
    </Column>
  )
}

/** Only where the browser can do it. */
function PushSwitch() {
  const [push, setPush] = useState<{ on: boolean; blocked: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!("Notification" in window) || !("PushManager" in window) || !("serviceWorker" in navigator)) return
    setPush({ on: false, blocked: Notification.permission === "denied" })
    isPushNotificationEnabled().then((on) => setPush((now) => now && { ...now, on }))
  }, [])
  if (!push) return null

  const change = async () => {
    setBusy(true)
    setFailed(false)
    try {
      if (push.on) await disablePushNotifications()
      const on = push.on ? false : await enablePushNotifications()
      const blocked = Notification.permission === "denied"
      setPush({ on, blocked })
      setFailed(!push.on && !on && !blocked)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  const hint = push.blocked ? "Blocked. Allow notifications for Castd in your browser settings." : failed ? "That didn’t work. Try again." : "Also when Castd is closed"
  return (
    <div className="border-b border-line pb-1">
      <SwitchRow label="Notify me on this device" hint={hint} on={push.on} busy={busy || push.blocked} onChange={change} />
    </div>
  )
}
