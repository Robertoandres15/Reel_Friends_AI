import { Suspense } from "react"
import { EverythingScreen } from "@/components/now/everything-screen"
import { PageLoader } from "@/components/page-loader"

export default function EverythingPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <EverythingScreen />
    </Suspense>
  )
}
