"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { PageLoader } from "@/components/page-loader"

/** Explore became part of Everything. The iPhone build has no server, so this redirects in the page. */
export default function ExplorePage() {
  const router = useRouter()
  useEffect(() => router.replace("/everything"), [router])
  return <PageLoader />
}
