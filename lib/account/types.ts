import type { Friend } from "@/lib/now/types"

/** What the menu and the profile rows show about me. */
export type MeResponse = { me: Friend; matches: number; unread: number; requests: number }
