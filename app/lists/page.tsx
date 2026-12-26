import { Suspense } from "react"
import { ListsScreen } from "@/components/lists/lists-screen"
import { PageLoader } from "@/components/page-loader"

export default function ListsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ListsScreen />
    </Suspense>
  )
}
