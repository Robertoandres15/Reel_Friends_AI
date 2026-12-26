import type { Metadata } from "next"
import { Suspense } from "react"
import { InviteScreen } from "@/components/invites/invite-screen"
import { PageLoader } from "@/components/page-loader"

const title = "Join me on Castd"
const description = "Save what you want to watch. When a friend saves the same thing, you both get the match."

export const metadata: Metadata = { title, description, openGraph: { title, description }, robots: { index: false } }

export default function InvitePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <InviteScreen />
    </Suspense>
  )
}
