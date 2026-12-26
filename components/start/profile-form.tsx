"use client"

import { useRouter } from "next/navigation"
import { type FormEvent, useEffect, useState } from "react"
import { Stage } from "@/components/castd/artwork"
import { Button } from "@/components/castd/button"
import { Field, TextArea } from "@/components/castd/field"
import { LoadingState, OfflineNotice, useOnline } from "@/components/castd/states"
import { Wordmark } from "@/components/castd/wordmark"
import { HOUSE_ART } from "@/components/now/api"
import type { Session } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"

const NOWHERE = { username: "", zip: "", city: "", state: "", phone: "", bio: "" }

type Values = typeof NOWHERE

/** The first step after making an account. Day one (/start) comes next. */
export function ProfileForm() {
  const router = useRouter()
  const online = useOnline()
  const [me, setMe] = useState<string | null>(null)
  const [values, setValues] = useState(NOWHERE)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const set = (change: Partial<Values>) => setValues((now) => ({ ...now, ...change }))

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data: { session } }: { data: { session: Session | null } }) => {
        if (session) setMe(session.user.id)
        else router.replace("/auth/login?error=session_expired")
      })
      .catch(() => router.replace("/auth/login?error=auth_error"))
  }, [router])

  const changeZip = async (text: string) => {
    const zip = text.replace(/\D/g, "").slice(0, 5)
    set({ zip })
    if (zip.length < 5) return
    try {
      const response = await fetch(`https://api.zippopotam.us/us/${zip}`)
      const place = response.ok ? (await response.json()).places?.[0] : null
      // Only if the zip code hasn't been changed again since.
      if (place) setValues((now) => (now.zip === zip ? { ...now, city: place["place name"], state: place["state abbreviation"] } : now))
    } catch {
      // City and state can still be typed in.
    }
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!me || saving) return
    setSaving(true)
    setProblem(null)
    try {
      const db = createClient()
      const {
        data: { session },
      } = await db.auth.getSession()
      if (session?.user.id !== me) return router.replace("/auth/login?error=session_expired")

      const { username, bio, city, state, zip, phone } = values
      const profile = {
        id: me,
        username,
        display_name: username,
        bio: bio.trim() || null,
        city: city.trim() || null,
        state: state || null,
        zip_code: zip || null,
        phone_number: phone || null,
      }
      const existing = await db.from("users").select("id").eq("id", me).maybeSingle()
      if (existing.error) throw existing.error
      const { error } = existing.data ? await db.from("users").update(profile).eq("id", me) : await db.from("users").insert(profile)
      if (error?.code === "23505") {
        setProblem("That username is taken. Try another.")
        setSaving(false)
        return
      }
      if (error) throw error
      router.replace("/start")
    } catch (error) {
      console.error("Profile setup error:", error)
      setProblem("That didn’t save. Try again.")
      setSaving(false)
    }
  }

  return (
    <Stage art={HOUSE_ART}>
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-6 pb-[var(--safe-bottom)] pt-[calc(var(--safe-top)+7px)]">
        <Wordmark />
        {!me ? (
          <LoadingState />
        ) : (
          <form onSubmit={save} className="flex flex-1 flex-col gap-5 pt-[26px]">
            <h1 className="text-[44px] font-medium leading-[1.02]">What should friends call you?</h1>
            <div className="-mx-6">
              <OfflineNotice />
            </div>
            <Field
              label="Username"
              hint="Small letters, numbers and _. Friends find you by it."
              required
              maxLength={30}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={values.username}
              onChange={(event) => set({ username: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })}
            />
            <h2 className="pt-2 text-[22px] font-medium leading-tight">
              A bit more <span className="text-[17px] font-normal text-soft">if you like</span>
            </h2>
            <div className="grid grid-cols-[1fr_1.6fr_0.8fr] gap-2.5">
              <Field label="Zip code" inputMode="numeric" autoComplete="postal-code" value={values.zip} onChange={(event) => changeZip(event.target.value)} />
              <Field label="City" autoComplete="address-level2" maxLength={80} value={values.city} onChange={(event) => set({ city: event.target.value })} />
              <Field label="State" autoComplete="address-level1" value={values.state} onChange={(event) => set({ state: event.target.value.replace(/[^a-z]/gi, "").toUpperCase().slice(0, 2) })} />
            </div>
            <Field
              label="Phone number"
              type="tel"
              autoComplete="tel-national"
              value={values.phone}
              onChange={(event) => set({ phone: event.target.value.replace(/\D/g, "").replace(/^(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3") })}
            />
            <TextArea label="What do you like to watch?" rows={2} maxLength={500} value={values.bio} onChange={(event) => set({ bio: event.target.value })} />
            <div className="mt-auto flex flex-col gap-3 pt-2">
              <p role="alert" className="text-[16px] font-medium empty:hidden">
                {problem}
              </p>
              <Button look="lamp" type="submit" className="h-[66px] text-[23px]" disabled={saving || !online || !values.username}>
                Continue
              </Button>
            </div>
          </form>
        )}
      </div>
    </Stage>
  )
}
