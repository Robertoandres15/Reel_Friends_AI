import { Suspense } from "react"
import { FriendScreen } from "@/components/account/friend-screen"
import { PageLoader } from "@/components/page-loader"

export default function FriendProfilePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <FriendScreen />
    </Suspense>
  )
}
