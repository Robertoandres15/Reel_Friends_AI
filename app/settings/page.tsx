import { Suspense } from "react"
import { SettingsScreen } from "@/components/account/settings-screen"
import { PageLoader } from "@/components/page-loader"

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SettingsScreen />
    </Suspense>
  )
}
