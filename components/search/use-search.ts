"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { call, SignedOutError } from "@/components/now/api"
import type { SearchResponse } from "@/lib/search/find"

type Results = Pick<SearchResponse, "titles" | "people" | "page" | "more">
type State = { status: "loading" } | { status: "error" } | ({ status: "ready"; loadingMore: boolean; moreFailed: boolean } & Results)

/** Results for one address, such as "q=fern". Mount again (with a key) when it changes. */
export function useSearch(query: string) {
  const router = useRouter()
  const [state, setState] = useState<State>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let current = true
    call<SearchResponse>(`/api/search?${query}`).then(
      (found) => current && setState({ status: "ready", loadingMore: false, moreFailed: false, ...found }),
      (error) => {
        if (!current) return
        if (error instanceof SignedOutError) router.replace("/auth/login")
        else setState({ status: "error" })
      },
    )
    return () => {
      current = false
    }
  }, [query, attempt, router])

  const retry = () => {
    setState({ status: "loading" })
    setAttempt((n) => n + 1)
  }

  const showMore = async () => {
    if (state.status !== "ready" || state.loadingMore) return
    setState({ ...state, loadingMore: true, moreFailed: false })
    try {
      const next = await call<SearchResponse>(`/api/search?${query}&page=${state.page + 1}`)
      const known = new Set(state.titles.map((title) => title.key))
      const titles = [...state.titles, ...next.titles.filter((title) => !known.has(title.key))]
      if (mounted.current) setState({ ...state, titles, page: next.page, more: next.more, loadingMore: false, moreFailed: false })
    } catch {
      if (mounted.current) setState({ ...state, loadingMore: false, moreFailed: true })
    }
  }

  return { state, retry, showMore }
}
