import type { Friend, Title, TitleDetails } from "@/lib/now/types"

export type Providers = { stream: string[]; rent: string[]; buy: string[]; link: string | null }

/** Everything on the title page that is the same for everyone. */
export type TitleInfo = Title &
  Omit<TitleDetails, "facts"> & {
    /** Such as "2026, 2h 08m, Mystery". */
    facts: string | null
    overview: string | null
    providers: Providers
  }

export type MyList = { id: string; name: string; /** Set when this title is in the list. */ itemId: string | null }

/** What friends and I did with this title. */
export type TitleSocial = {
  savedBy: Friend[]
  recommendedBy: (Friend & { note: string | null })[]
  wishlists: MyList[]
  recommendation: { itemId: string; note: string | null } | null
}

export type TitlePage = {
  title: TitleInfo
  /** Null for someone who opened a shared link without signing in. */
  social: TitleSocial | null
}

export const NOTE_MAX = 140
export const LIST_NAME_MAX = 60
