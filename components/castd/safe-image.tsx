"use client"

import { type ReactNode, useState } from "react"

type Props = { src: string; alt: string; className?: string; fallback?: ReactNode }

/** An image that gives way to `fallback` instead of a broken icon. */
export function SafeImage({ src, alt, className, fallback = null }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  if (failed === src) return fallback
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already sized by TMDB or our storage
    <img
      // An image can fail before React attaches onError, so also check when it mounts.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) setFailed(src)
      }}
      src={src}
      alt={alt}
      draggable={false}
      className={className}
      onError={() => setFailed(src)}
    />
  )
}
