import { randomInt } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { must, toFriend, type UserRow } from "@/lib/now/load"
import { BLOCKED } from "@/lib/safety/server"
import type { AcceptResponse, InviteOutcome, InvitePreview } from "./types"

const DAY = 86_400_000
const LASTS = 30 * DAY
const PER_DAY = 30
// No 0, 1, i, l or o, which are easy to misread.
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"

const newCode = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("")

/** `admin` everywhere here: the table is closed to the public key. */
export async function createInvite(admin: SupabaseClient, me: string): Promise<string | null> {
  const recent = must<{ code: string; accepted_at: string | null }[]>(
    await admin
      .from("invites")
      .select("code, accepted_at")
      .eq("sender_id", me)
      .gt("created_at", new Date(Date.now() - DAY).toISOString())
      .order("created_at", { ascending: false })
      .limit(PER_DAY),
  )
  // Past the daily limit, hand back an unused link instead of making more.
  if (recent.length >= PER_DAY) return recent.find((invite) => !invite.accepted_at)?.code ?? null
  const code = newCode()
  const { error } = await admin.from("invites").insert({ code, sender_id: me })
  if (error) throw error
  return code
}

async function person(admin: SupabaseClient, id: string) {
  const [row] = must<UserRow[]>(await admin.from("users").select("id, username, display_name, avatar_url").eq("id", id))
  return row ? toFriend(row) : null
}

export async function previewInvite(admin: SupabaseClient, code: string): Promise<InvitePreview | null> {
  const [invite] = must<{ sender_id: string; accepted_at: string | null; created_at: string }[]>(
    await admin.from("invites").select("sender_id, accepted_at, created_at").eq("code", code),
  )
  const from = invite && (await person(admin, invite.sender_id))
  if (!from) return null
  return { from: { name: from.name, photo: from.photo }, open: !invite.accepted_at && Date.now() - Date.parse(invite.created_at) < LASTS }
}

type Accepted = { sender: string | null; outcome: InviteOutcome | "unknown"; changed: boolean }

export async function acceptInvite(admin: SupabaseClient, me: string, code: string): Promise<AcceptResponse | null> {
  const result = await admin.rpc("accept_invite", { p_me: me, p_code: code })
  // One of us blocked the other. Said the same way as a link that doesn't exist.
  if (result.error?.code === BLOCKED) return null
  const [{ sender, outcome, changed }] = must<Accepted[]>(result)
  if (!sender || outcome === "unknown") return null
  const [from, mine] = await Promise.all([person(admin, sender), person(admin, me)])
  if (changed) {
    const name = mine?.name ?? "Someone"
    const asked = outcome === "requested"
    const { error } = await admin.from("notifications").insert({
      user_id: sender,
      type: asked ? "friend_request_received" : "friend_request_accepted",
      title: asked ? "New Friend Request" : "Invite accepted",
      message: asked ? `${name} sent you a friend request` : `${name} accepted your invite`,
      from_user_id: me,
      related_id: me,
      related_type: "friend",
    })
    // They are friends already, so a failed notification must not report otherwise.
    if (error) console.error("Invite notification error:", error)
  }
  return { outcome, name: from?.name ?? "Your friend" }
}
