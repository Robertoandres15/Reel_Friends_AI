"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { ErrorState, LoadingState, OfflineNotice } from "@/components/castd/states"
import { TopNav } from "@/components/castd/top-nav"
import { HOUSE_ART, plainDetails } from "@/components/now/api"
import { useDetails } from "@/components/now/use-details"
import { useLoad } from "@/components/now/use-now"
import type { MatchesResponse } from "@/lib/matches/types"
import { getMatches } from "./api"
import { BeforeScreen } from "./before-screen"
import { MatchStage } from "./match-stage"

/** /matches, or /matches?id=movie-550 to open one. */
export function MatchesScreen() {
  const { state, reload } = useLoad(getMatches)
  const id = useSearchParams().get("id")
  if (state.status === "ready" && state.data.matches.length > 0) return <Matches key={id} data={state.data} id={id} />
  if (state.status === "ready" && state.data.before) return <BeforeScreen me={state.data.me} before={state.data.before} />

  return (
    <Stage art={HOUSE_ART}>
      <TopNav />
      <OfflineNotice />
      {state.status === "loading" && <LoadingState label="Finding your matches" />}
      {state.status === "error" && <ErrorState onRetry={reload} />}
    </Stage>
  )
}

function Matches({ data, id }: { data: MatchesResponse; id: string | null }) {
  const router = useRouter()
  const [matches, setMatches] = useState(data.matches)
  const [index, setIndex] = useState(() => Math.max(data.matches.findIndex((match) => match.key === id), 0))
  const details = useDetails(matches, index, data.details)
  const match = matches[index]
  const missing = !!id && !data.matches.some((candidate) => candidate.key === id)
  const count = matches.filter((candidate) => candidate.stage !== "out" && candidate.stage !== "ended").length

  // An old link, such as a notification for a match that has ended.
  useEffect(() => {
    if (missing) router.replace("/matches")
  }, [missing, router])

  const next = () => {
    if (index + 1 < matches.length) setIndex(index + 1)
    else router.push("/now")
  }

  const detail = details[match.key]
  if (!detail) {
    return (
      <Stage art={plainDetails(match).art}>
        <TopNav matches={count} me={data.me} />
        <LoadingState label={match.title} />
      </Stage>
    )
  }
  return (
    <MatchStage
      key={match.key}
      match={match}
      detail={detail}
      count={count}
      me={data.me}
      section="/matches"
      onNext={next}
      onChange={(updated) => setMatches((all) => all.map((candidate) => (candidate.key === updated.key ? updated : candidate)))}
    />
  )
}
