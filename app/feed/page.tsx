"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { PageLoader } from "@/components/page-loader"

/** The feed became Now. Sign-in, emails and old links still come here. The iPhone build has no server, so this redirects in the page. */
export default function FeedPage() {
  const router = useRouter()
  useEffect(() => router.replace("/now"), [router])
  return <PageLoader />
}
