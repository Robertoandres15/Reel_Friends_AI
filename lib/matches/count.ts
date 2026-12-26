import type { loadNow } from "@/lib/now/load"
import type { Friend } from "@/lib/now/types"
import { requireAdminClient } from "@/lib/supabase/admin"
import { loadMatches, shownMatches } from "./load"

type Loaded = Omit<Awaited<ReturnType<typeof loadNow>>, "me"> & { me: Friend }

/** Only the number in the menu, so a screen still opens if votes can't be read. */
export async function countMatches(now: Loaded): Promise<number> {
  try {
    return shownMatches(await loadMatches(requireAdminClient(), now)).length
  } catch (error) {
    console.error("Match count error:", error)
    return 0
  }
}
