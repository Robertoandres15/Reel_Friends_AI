import { Suspense } from "react"
import { PageLoader } from "@/components/page-loader"
import { TitleScreen } from "@/components/title/title-screen"

export default function MoviePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TitleScreen mediaType="movie" />
    </Suspense>
  )
}
