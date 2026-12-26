import { Suspense } from "react"
import { PageLoader } from "@/components/page-loader"
import { TitleScreen } from "@/components/title/title-screen"

export default function SeriesPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TitleScreen mediaType="tv" />
    </Suspense>
  )
}
