"use client"

import { type FormEvent, useState } from "react"
import { Button } from "@/components/castd/button"
import { Field } from "@/components/castd/field"
import { useOnline } from "@/components/castd/states"
import { createClient } from "@/lib/supabase/client"
import { DeleteAccount } from "./delete-account"
import { RowButton, Section } from "./page-parts"

export function Security({ email }: { email: string }) {
  const online = useOnline()
  const [password, setPassword] = useState("")
  const [again, setAgain] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const change = async (event: FormEvent) => {
    event.preventDefault()
    if (password !== again) return setNote("Those passwords don’t match.")
    setBusy(true)
    setNote(null)
    try {
      const { error } = await createClient().auth.updateUser({ password })
      if (error) throw error
      setPassword("")
      setAgain("")
      setNote("Password changed")
    } catch (error) {
      console.error("Error updating password:", error)
      setNote(error instanceof Error && error.message ? error.message : "That didn’t save. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Section title="Email" className="pt-1">
        <p className="break-words text-[19px]">{email}</p>
      </Section>
      <Section title="Password">
        <form onSubmit={change} className="flex flex-col gap-4">
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <Field label="New password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <Field label="New password again" type="password" autoComplete="new-password" value={again} onChange={(event) => setAgain(event.target.value)} />
          <p role="status" className="text-[17px] font-medium empty:hidden">
            {note}
          </p>
          <Button look="lamp" type="submit" disabled={busy || !online || !password || !again}>
            {busy ? "Saving" : "Change password"}
          </Button>
        </form>
      </Section>
      <Section title="Your account">
        <div className="border-b border-line">
          <RowButton onClick={() => setDeleting(true)}>Delete account</RowButton>
        </div>
      </Section>
      {deleting && <DeleteAccount email={email} onClose={() => setDeleting(false)} />}
    </>
  )
}
