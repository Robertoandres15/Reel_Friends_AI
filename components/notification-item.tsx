"use client"

import { formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { useState } from "react"
import { focusRing } from "@/components/castd/button"
import { Icon, type IconName } from "@/components/castd/icons"
import { Person } from "@/components/castd/person"
import { call } from "@/components/now/api"
import { cn } from "@/lib/utils"

export type Notification = {
  id: string
  type: string
  title: string | null
  message: string | null
  read: boolean
  created_at: string
  from_user_id?: string | null
  related_id?: string | null
  data?: { key?: string } | null
  from_user?: { display_name: string | null; username?: string | null; avatar_url?: string | null } | null
}

const icons: Record<string, IconName> = {
  friend_request_received: "plus",
  friend_request_accepted: "check",
  list_like: "heart",
  list_comment: "comment",
  list_shared: "share",
  recommendation_added_to_wishlist: "check",
}

export function notificationLink({ type, data, related_id }: Notification): string {
  const key = data?.key && encodeURIComponent(data.key)
  switch (type) {
    case "friend_request_received":
    case "friend_request_accepted":
      return "/friends"
    case "mutual_match":
    case "everyone_in":
    case "time_suggested":
      return key ? `/matches?id=${key}` : "/matches"
    case "night_planned":
      return key ? `/matches/night?id=${key}` : "/matches"
    case "list_comment":
    case "list_like":
    case "list_shared":
      return related_id ? `/lists/detail?id=${related_id}` : "/lists"
    case "recommendation_added_to_wishlist":
      return "/profile"
    default:
      return "/now"
  }
}

export function NotificationItem({ notification, onRead }: { notification: Notification; onRead: (id: string) => void }) {
  const [busy, setBusy] = useState(false)
  const { from_user: from, read } = notification
  const title = notification.title || "Notification"

  const markRead = async () => {
    setBusy(true)
    try {
      await call(`/api/notifications/${notification.id}/read`, "PATCH")
      onRead(notification.id)
    } catch (error) {
      console.error("Failed to mark notification as read:", error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex items-start gap-1 border-t border-line">
      <Link href={notificationLink(notification)} className={cn("flex min-w-0 flex-1 gap-3.5 py-4", focusRing)}>
        {from ? (
          <Person id={notification.from_user_id ?? title} name={from.display_name || from.username || "Friend"} photo={from.avatar_url} size={44} decorative />
        ) : (
          <span className="flex size-11 flex-none items-center justify-center rounded-full bg-panel">
            <Icon name={icons[notification.type] ?? "heart"} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={cn("block break-words text-[19px] leading-[1.25]", read ? "text-soft" : "font-semibold")}>
            {!read && <span className="sr-only">New: </span>}
            {title}
          </span>
          <span className={cn("block break-words pt-0.5 text-[17px] leading-[1.35]", read && "text-soft")}>{notification.message || "You have a new notification"}</span>
          <span className="block pt-1 text-[15px] text-soft">{formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}</span>
        </span>
      </Link>
      {!read && (
        <button type="button" disabled={busy} onClick={markRead} aria-label={`Mark as read: ${title}`} className={cn("mt-3 flex size-11 flex-none items-center justify-center rounded-full disabled:opacity-50", focusRing)}>
          <Icon name="check" />
        </button>
      )}
    </li>
  )
}
