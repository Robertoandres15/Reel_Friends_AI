import { Suspense } from "react"
import { ListScreen } from "@/components/lists/list-screen"
import { PageLoader } from "@/components/page-loader"

export default function ListDetailPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ListScreen />
    </Suspense>
  )
}
