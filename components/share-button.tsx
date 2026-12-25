"use client"

import { useState } from "react"
import { Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { shareTitle } from "@/lib/share"

interface ShareButtonProps {
  type: "movie" | "tv"
  id: number
  title: string
}

export function ShareButton({ type, id, title }: ShareButtonProps) {
  const [label, setLabel] = useState("Share")

  const handleShare = async () => {
    const result = await shareTitle(type, id, title)
    if (result === "copied" || result === "failed") {
      setLabel(result === "copied" ? "Link copied" : "Couldn't share")
      setTimeout(() => setLabel("Share"), 2000)
    }
  }

  return (
    <Button
      variant="outline"
      onClick={handleShare}
      className="border-white/20 text-white hover:bg-white/10 bg-transparent"
    >
      <Share2 className="h-4 w-4 mr-2" />
      <span aria-live="polite">{label}</span>
    </Button>
  )
}
