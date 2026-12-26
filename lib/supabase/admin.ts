import { createClient } from "@supabase/supabase-js"

/** For work that can't be done without it. */
export function requireAdminClient() {
  const admin = createAdminClient()
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set")
  return admin
}

/** Server only. Skips the database rules, so check who is asking first. Null when no key is set. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return null
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } })
}
