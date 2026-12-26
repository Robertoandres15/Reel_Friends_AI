"use client"

import { useEffect, useRef, useState } from "react"
import type { Title, TitleDetails } from "@/lib/now/types"
import { getDetails, plainDetails } from "./api"

const AHEAD = 3

/** Keeps artwork ready for the next few titles, so a decision never waits for it. */
export function useDetails(titles: Title[], index: number, first: Record<string, TitleDetails>) {
  const [details, setDetails] = useState(first)
  const asked = useRef(new Set(Object.keys(first)))

  useEffect(() => {
    const wanted = titles.slice(index, index + AHEAD).filter((title) => !asked.current.has(title.key))
    if (wanted.length === 0) return
    for (const title of wanted) asked.current.add(title.key)
    getDetails(wanted.map((title) => title.key))
      .catch(() => ({}) as Record<string, TitleDetails>)
      .then((found) => {
        // A title without details still shows, with the poster we already have.
        const plain = Object.fromEntries(wanted.map((title) => [title.key, plainDetails(title)]))
        setDetails((before) => ({ ...before, ...plain, ...found }))
      })
  }, [titles, index])

  const next = titles[index + 1]
  const src = next && details[next.key]?.art.src
  useEffect(() => {
    if (src) new Image().src = src
  }, [src])

  return details
}
