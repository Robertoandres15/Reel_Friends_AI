"use client"

import { type ReactNode, useSyncExternalStore } from "react"
import { Button } from "./button"

/** Fills the space under the nav while a screen loads. */
export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-1 items-center justify-center px-gutter text-[17px] text-soft">
      <span className="animate-pulse motion-reduce:animate-none">{label}</span>
    </div>
  )
}

type MessageProps = {
  title: string
  children?: ReactNode
  action?: ReactNode
}

/** Empty screens, and the base for the error screen. */
export function MessageState({ title, children, action }: MessageProps) {
  return (
    <div className="flex flex-1 flex-col justify-end gap-3.5 px-gutter pb-[var(--safe-bottom)] pt-10 text-white">
      <h1 className="text-[44px] font-medium leading-[1.02]">{title}</h1>
      {children && <p className="text-[18px] leading-[1.35] text-soft">{children}</p>}
      {action && <div className="flex flex-col gap-2 pt-3">{action}</div>}
    </div>
  )
}

export function ErrorState({ onRetry, children }: { onRetry: () => void; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-1 flex-col">
      <MessageState
        title="That didn’t load"
        action={
          <Button look="lamp" onClick={onRetry}>
            Try again
          </Button>
        }
      >
        {children ?? "Something went wrong on our side. Your lists are safe."}
      </MessageState>
    </div>
  )
}

const subscribe = (update: () => void) => {
  window.addEventListener("online", update)
  window.addEventListener("offline", update)
  return () => {
    window.removeEventListener("online", update)
    window.removeEventListener("offline", update)
  }
}

export const useOnline = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )

/** One line under the nav. What is already on screen stays usable. */
export function OfflineNotice() {
  const online = useOnline()
  return (
    <div role="status" className="relative z-10 px-gutter">
      {!online && <p className="py-2 text-[16px] font-medium">You’re offline. Reconnect to save or vote.</p>}
    </div>
  )
}
