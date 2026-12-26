import { Suspense } from "react"
import { MatchesScreen } from "@/components/matches/matches-screen"
import { PageLoader } from "@/components/page-loader"

export default function MatchesPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <MatchesScreen />
    </Suspense>
  )
}
