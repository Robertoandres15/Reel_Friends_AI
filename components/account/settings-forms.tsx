"use client"

import { type ChangeEvent, type FormEvent, type ReactNode, useRef, useState } from "react"
import { Button } from "@/components/castd/button"
import { Field, TextArea } from "@/components/castd/field"
import { Person } from "@/components/castd/person"
import { useOnline } from "@/components/castd/states"
import { cleanPhone, cleanState, cleanZip, COMPANY, MOVIE_GENRES, SERIES_GENRES, SERVICES, type SettingsValues, THEATERS, toggled } from "@/lib/account/settings"
import { One, Several } from "./choices"

type FormProps = { values: SettingsValues; onChange: (part: Partial<SettingsValues>) => void; onSave: () => Promise<void> }

/** Save stays in reach at the bottom of a long form. */
function SettingsForm({ onSave, waiting, children }: { onSave: () => Promise<void>; waiting?: boolean; children: ReactNode }) {
  const online = useOnline()
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle")
  const save = async (event: FormEvent) => {
    event.preventDefault()
    setState("saving")
    try {
      await onSave()
      setState("saved")
    } catch (error) {
      console.error("Error saving settings:", error)
      setState("failed")
    }
  }
  return (
    <form onSubmit={save} onChange={() => setState((now) => (now === "saving" ? now : "idle"))} className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-5">{children}</div>
      <div className="sticky bottom-0 -mx-6 mb-[calc(-1*(var(--safe-bottom)+8px))] mt-4 bg-[linear-gradient(to_bottom,rgba(9,11,14,0),#090B0E_24px)] px-6 pb-[calc(var(--safe-bottom)+8px)] pt-7">
        <p role="status" className="pb-2 text-center text-[16px] font-medium empty:hidden">
          {state === "saved" ? "Saved" : state === "failed" ? "That didn’t save. Try again." : ""}
        </p>
        <Button look="lamp" type="submit" className="w-full" disabled={state === "saving" || waiting || !online}>
          {state === "saving" ? "Saving" : "Save"}
        </Button>
      </div>
    </form>
  )
}

const MAX_PHOTO = 5 * 1024 * 1024

export function EditProfile({ username, userId, values, onChange, onSave, onPhoto }: FormProps & { username: string; userId: string; onPhoto: () => void }) {
  const online = useOnline()
  const file = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const photo = input.files?.[0]
    if (!photo) return
    if (!photo.type.startsWith("image/")) return setNote("Choose an image file.")
    if (photo.size > MAX_PHOTO) return setNote("Choose a photo smaller than 5 MB.")
    setUploading(true)
    setNote(null)
    try {
      const body = new FormData()
      body.append("file", photo)
      const response = await fetch("/api/upload/avatar", { method: "POST", body })
      if (!response.ok) throw new Error(`Upload answered ${response.status}`)
      const { url } = await response.json()
      onChange({ avatar_url: url })
      onPhoto()
      setNote("Photo updated")
    } catch (error) {
      console.error("Error uploading avatar:", error)
      setNote("That photo didn’t upload. Try again.")
    } finally {
      setUploading(false)
      input.value = ""
    }
  }

  return (
    <SettingsForm onSave={onSave} waiting={uploading}>
      <div className="flex flex-wrap items-center gap-4">
        <Person id={userId} name={values.display_name || username} photo={values.avatar_url || null} size={88} decorative />
        <div className="flex flex-wrap gap-1">
          <Button size="sm" className="px-5" disabled={uploading || !online} onClick={() => file.current?.click()}>
            {uploading ? "Uploading" : values.avatar_url ? "Change photo" : "Add photo"}
          </Button>
          {values.avatar_url && (
            <Button
              size="sm"
              look="plain"
              disabled={uploading}
              onClick={() => {
                onChange({ avatar_url: "" })
                setNote("Save to remove your photo")
              }}
            >
              Remove
            </Button>
          )}
        </div>
        <input ref={file} type="file" accept="image/*" aria-label="Photo file" tabIndex={-1} onChange={upload} className="hidden" />
        <p role="status" className="w-full text-[16px] font-medium empty:hidden">
          {note}
        </p>
      </div>
      <Field label="Username" hint="Usernames can’t be changed" value={username} disabled />
      <Field label="Name" autoComplete="name" value={values.display_name} onChange={(event) => onChange({ display_name: event.target.value })} />
      <TextArea label="About you" rows={3} value={values.bio} onChange={(event) => onChange({ bio: event.target.value })} />
      <div className="grid grid-cols-[1fr_1.6fr_0.8fr] gap-2.5">
        <Field label="Zip code" inputMode="numeric" autoComplete="postal-code" value={values.zip_code} onChange={(event) => onChange({ zip_code: cleanZip(event.target.value) })} />
        <Field label="City" autoComplete="address-level2" value={values.city} onChange={(event) => onChange({ city: event.target.value })} />
        <Field label="State" autoComplete="address-level1" value={values.state} onChange={(event) => onChange({ state: cleanState(event.target.value) })} />
      </div>
      <Field label="Phone number" hint="Friends can find you by it" type="tel" autoComplete="tel-national" value={values.phone_number} onChange={(event) => onChange({ phone_number: cleanPhone(event.target.value) })} />
    </SettingsForm>
  )
}

export function WatchTastes({ values, onChange, onSave }: FormProps) {
  return (
    <SettingsForm onSave={onSave}>
      <div className="flex flex-col gap-8">
        <Several label="Where do you stream?" options={SERVICES} chosen={values.streaming_services} onToggle={(one) => onChange({ streaming_services: toggled(values.streaming_services, one) })} />
        <One label="Do you like going to movie theaters?" name="theaters" options={THEATERS} chosen={values.likes_theaters} onChoose={(likes_theaters) => onChange({ likes_theaters })} />
        {(values.likes_theaters === "yes" || values.likes_theaters === "sometimes") && (
          <One label="How do you usually go?" name="company" options={COMPANY} chosen={values.theater_companion} onChoose={(theater_companion) => onChange({ theater_companion })} />
        )}
        <Several label="Movies you like" options={MOVIE_GENRES} chosen={values.preferred_movie_genres} onToggle={(one) => onChange({ preferred_movie_genres: toggled(values.preferred_movie_genres, one) })} />
        <Several label="Series you like" options={SERIES_GENRES} chosen={values.preferred_series_genres} onToggle={(one) => onChange({ preferred_series_genres: toggled(values.preferred_series_genres, one) })} />
      </div>
    </SettingsForm>
  )
}
