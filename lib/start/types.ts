import type { Friend, Title, TitleDetails } from "@/lib/now/types"

export type StartResponse = {
  me: Friend
  /** On any wishlist of mine, newest first. */
  saved: Title[]
  /** People waiting for my answer to a friend request. */
  requests: { id: string; person: Friend }[]
  friends: Friend[]
  /** Popular titles I haven't saved, skipped or seen. Empty once enough are saved. */
  items: Title[]
  details: Record<string, TitleDetails>
  page: number
  more: boolean
}

export type Found = Friend & { username: string | null; status: "none" | "friends" | "sent" | "received"; /** The friend request, to accept it. */ requestId: string | null }
export type PeopleResponse = { people: Found[] }
