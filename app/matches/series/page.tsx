import { Suspense } from "react"
import { SeriesScreen } from "@/components/night/series-screen"
import { PageLoader } from "@/components/page-loader"

export default function SeriesPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SeriesScreen />
    </Suspense>
  )
}
