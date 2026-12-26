"use client"

import type { SupabaseClient } from "@supabase/supabase-js"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"
import { SignedOutError } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { type SettingsValues, toValues } from "@/lib/account/settings"
import { isNative } from "@/lib/capacitor"
import { clearSupabaseSession, createClient } from "@/lib/supabase/client"
import { AccountPage, AccountWaiting, Column, Heading, RowButton, RowLink, Section, useMe } from "./page-parts"
import { AdFree, type Plan } from "./settings-ad-free"
import { EditProfile, WatchTastes } from "./settings-forms"
import { Security } from "./settings-security"

type Loaded = { id: string; email: string; username: string; values: SettingsValues; plan: Plan }

/** Null when I still have to choose a username. */
async function loadSettings(db: SupabaseClient): Promise<Loaded | null> {
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) throw new SignedOutError()
  const { data: row, error } = await db.from("users").select("*").eq("id", user.id).maybeSingle()
  if (error) throw error
  if (!row?.username) return null
  if (row.id !== user.id) {
    await db.auth.signOut()
    throw new SignedOutError()
  }
  return { id: user.id, email: user.email ?? "", username: row.username, values: toValues(row), plan: { active: row.subscription_status === "active", until: row.subscription_expires_at } }
}

const TITLES = { profile: "Edit profile", watch: "What you watch", "ad-free": "Ad-free", security: "Sign-in and security" }
type SectionName = keyof typeof TITLES

export function SettingsScreen() {
  const router = useRouter()
  const { data: me, refresh } = useMe()
  const load = useCallback(async () => {
    const loaded = await loadSettings(createClient())
    if (loaded) return loaded
    router.replace("/onboarding")
    return new Promise<never>(() => {})
  }, [router])
  const { state, reload } = useLoad(load)
  if (state.status !== "ready") return <AccountWaiting me={me} state={state} label="Opening settings" onRetry={reload} />
  return (
    <AccountPage me={me}>
      <Settings loaded={state.data} onSaved={refresh} />
    </AccountPage>
  )
}

function Settings({ loaded, onSaved }: { loaded: Loaded; onSaved: () => void }) {
  const router = useRouter()
  const wanted = useSearchParams().get("section") ?? ""
  const [values, setValues] = useState(loaded.values)
  const [plan, setPlan] = useState(loaded.plan)
  const [problem, setProblem] = useState<string | null>(null)
  // Apple doesn't allow outside payments in the iPhone app.
  const section = wanted in TITLES && !(wanted === "ad-free" && isNative()) ? (wanted as SectionName) : null

  const change = (part: Partial<SettingsValues>) => setValues((now) => ({ ...now, ...part }))
  const save = async () => {
    const { error } = await createClient()
      .from("users")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", loaded.id)
    if (error) throw error
    onSaved()
  }
  const signOut = async () => {
    setProblem(null)
    try {
      clearSupabaseSession()
      await createClient().auth.signOut()
      router.push("/")
    } catch (error) {
      console.error("Error signing out:", error)
      setProblem("Couldn’t sign out. Try again.")
    }
  }

  if (section)
    return (
      <Column key={section}>
        <Heading title={TITLES[section]} back={{ href: "/settings", label: "Back to settings" }} />
        {section === "profile" && <EditProfile username={loaded.username} userId={loaded.id} values={values} onChange={change} onSave={save} onPhoto={onSaved} />}
        {section === "watch" && <WatchTastes values={values} onChange={change} onSave={save} />}
        {section === "ad-free" && <AdFree plan={plan} onChange={setPlan} />}
        {section === "security" && <Security email={loaded.email} />}
      </Column>
    )

  const open = (name: SectionName) => `/settings?section=${name}`
  return (
    <Column>
      <Heading title="Settings" back={{ href: "/profile", label: "Back to your profile" }} />
      <Section title="You" className="pt-1">
        <RowLink href={open("profile")}>{TITLES.profile}</RowLink>
        <RowLink href={open("watch")}>{TITLES.watch}</RowLink>
        <RowLink href="/notifications">Notifications</RowLink>
        <RowLink href={open("security")}>{TITLES.security}</RowLink>
        {!isNative() && (
          <RowLink href={open("ad-free")} note={plan.active ? "On" : undefined}>
            {TITLES["ad-free"]}
          </RowLink>
        )}
      </Section>
      <Section title="Castd">
        <RowLink href="/support">Help</RowLink>
        <RowLink href="/legal/terms">Terms of Service</RowLink>
        <RowLink href="/legal/privacy">Privacy Policy</RowLink>
      </Section>
      <div className="mt-8 border-b border-line">
        <RowButton onClick={signOut}>Sign out</RowButton>
      </div>
      <p className="break-words pt-4 text-[16px] text-soft">Signed in as {loaded.email}</p>
      <p role="alert" className="pt-2 text-[17px] font-medium empty:hidden">
        {problem}
      </p>
    </Column>
  )
}
