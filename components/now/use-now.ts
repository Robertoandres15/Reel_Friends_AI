"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { AnswerError, getNow, SignedOutError } from "./api"

type State<T> = { status: "loading" } | { status: "error"; /** There is no such thing, or it isn't mine to see. */ missing: boolean } | { status: "ready"; data: T }

/** Loads a screen's data once. `load` must not change between renders. */
export function useLoad<T>(load: () => Promise<T>) {
  const router = useRouter()
  const [state, setState] = useState<State<T>>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    load().then(
      (data) => current && setState({ status: "ready", data }),
      (error) => {
        if (!current) return
        // The website redirects before this; the iPhone app has no server to do it.
        if (error instanceof SignedOutError) router.replace("/auth/login")
        else setState({ status: "error", missing: error instanceof AnswerError && error.status === 404 })
      },
    )
    return () => {
      current = false
    }
  }, [attempt, load, router])

  const reload = useCallback(() => {
    setState({ status: "loading" })
    setAttempt((n) => n + 1)
  }, [])

  return { state, reload }
}

/** The queue, shared by Now and Everything. */
export const useNow = () => useLoad(getNow)
