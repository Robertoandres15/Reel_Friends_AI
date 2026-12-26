import { Suspense } from "react"
import { PageLoader } from "@/components/page-loader"
import { DiscoverScreen } from "@/components/search/discover-screen"

export default function SearchPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <DiscoverScreen />
    </Suspense>
  )
}
