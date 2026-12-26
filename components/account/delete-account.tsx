"use client"

import Link from "next/link"
import { type FormEvent, useState } from "react"
import { Button, textLink } from "@/components/castd/button"
import { Field } from "@/components/castd/field"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import { AnswerError, call, SignedOutError } from "@/components/now/api"
import { clearSupabaseSession } from "@/lib/supabase/client"

const problemWith = (error: unknown) => {
  if (error instanceof AnswerError && error.status === 403) return "That password isn’t right."
  // An earlier try may have worked without its answer reaching us.
  if (error instanceof SignedOutError) return "You’re signed out. If you can’t sign back in, your account is already deleted."
  return "We couldn’t confirm that. Try again."
}

/** Forgets everything about them on this device. */
function forget() {
  clearSupabaseSession()
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("castd-")) localStorage.removeItem(key)
  } catch {
    // Private windows can refuse storage, and then nothing was kept.
  }
}

// A full load, so nothing from the old session stays in memory.
const leave = () => window.location.replace("/")

export function DeleteAccount({ email, onClose }: { email: string; onClose: () => void }) {
  const online = useOnline()
  const [password, setPassword] = useState("")
  const [stage, setStage] = useState<"ask" | "busy" | "done">("ask")
  const [problem, setProblem] = useState<string | null>(null)

  const remove = async (event: FormEvent) => {
    event.preventDefault()
    setStage("busy")
    setProblem(null)
    try {
      await call("/api/me/delete", "POST", { password })
      forget()
      setStage("done")
    } catch (error) {
      setProblem(problemWith(error))
      setStage("ask")
    }
  }

  if (stage === "done")
    return (
      <Sheet title="Your account is deleted" onClose={leave}>
        <p role="status" className="text-[18px] leading-[1.4] text-soft">
          Thanks for watching with us. You can come back any time with a new account.
        </p>
        <Button className="flex-none" onClick={leave}>
          Done
        </Button>
      </Sheet>
    )

  return (
    <Sheet title="Delete your account?" onClose={() => stage === "ask" && onClose()}>
      <form onSubmit={remove} className="-mx-6 flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-1">
        <p className="text-[18px] leading-[1.4] text-soft">
          This deletes your profile, photo, lists, comments, friends and matches right away. It can’t be undone. Friends keep group matches that still have two or more people.
        </p>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <Field label="Your password" type="password" autoComplete="current-password" maxLength={200} value={password} onChange={(event) => setPassword(event.target.value)} />
        <p role="alert" className="text-[17px] font-medium empty:hidden">
          {problem}
        </p>
        <Button type="submit" className="flex-none" disabled={stage === "busy" || !online || !password}>
          {stage === "busy" ? "Deleting" : "Delete my account"}
        </Button>
        <Button look="plain" size="sm" className="flex-none" disabled={stage === "busy"} onClick={onClose}>
          Keep my account
        </Button>
        <p className="text-center text-[16px] text-soft">
          <Link href="/auth/forgot-password" className={`${textLink} inline-flex min-h-[44px] items-center`}>
            Forgot your password?
          </Link>
        </p>
      </form>
    </Sheet>
  )
}
