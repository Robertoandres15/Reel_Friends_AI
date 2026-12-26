"use client"

// Development only: the .dev.tsx ending keeps this page out of every build.
// The dot in the address keeps it clear of the sign-in check. Playwright supplies /__sample/ images.
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { Stage } from "@/components/castd/artwork"
import { Button } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { ErrorState, LoadingState, MessageState, OfflineNotice } from "@/components/castd/states"
import { TopNav } from "@/components/castd/top-nav"

const sample = (name: string) => `/__sample/${name}.jpg`

function Preview() {
  const params = useSearchParams()
  const show = params.get("show") ?? "tall"
  const me = { id: "you", name: "You", photo: params.has("initials") ? null : sample("av_you") }
  const nav = <TopNav section="/now" matches={3} me={me} />

  if (["loading", "empty", "error"].includes(show)) {
    return (
      <Stage art={{ kind: "poster", src: null, background: "#090B0E" }}>
        {nav}
        <OfflineNotice />
        {show === "loading" && <LoadingState />}
        {show === "error" && <ErrorState onRetry={() => {}} />}
        {show === "empty" && (
          <MessageState title="You’re all caught up" action={<Button look="lamp">Find something</Button>}>
            Nothing is waiting for you right now.
          </MessageState>
        )}
      </Stage>
    )
  }

  if (show === "people") {
    const names = ["Maya Ortiz", "Dev", "Tomás Ruiz", "Jo Lindqvist", "Priya N", "Theo", "Zoë", "李 雷"]
    return (
      <Stage art={{ kind: "poster", src: null, background: "#090B0E" }}>
        {nav}
        <div className="grid grid-cols-4 gap-6 p-6">
          {names.map((name) => (
            <Person key={name} id={name} name={name} size={64} ring="lamp" />
          ))}
          <Person id="broken" name="Broken Photo" photo="/__sample/missing.jpg" size={64} ring="white" />
        </div>
      </Stage>
    )
  }

  return null
}

export default function PreviewPage() {
  return (
    <Suspense>
      <Preview />
    </Suspense>
  )
}
