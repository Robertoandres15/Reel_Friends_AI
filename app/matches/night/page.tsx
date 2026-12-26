import { Suspense } from "react"
import { NightScreen } from "@/components/night/night-screen"
import { PageLoader } from "@/components/page-loader"

export default function NightPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <NightScreen />
    </Suspense>
  )
}
