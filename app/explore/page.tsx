"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { PageLoader } from "@/components/page-loader"

/** Explore became Search. The iPhone build has no server, so this redirects in the page. */
export default function ExplorePage() {
  const router = useRouter()
  useEffect(() => router.replace("/search"), [router])
  return <PageLoader />
}
