import type { Friend, Title } from "@/lib/now/types"

export type ListType = "wishlist" | "recommendations"

export type ListInfo = { id: string; name: string; type: ListType; isPublic: boolean }

/** One list on the Lists screen. */
export type ListCard = ListInfo & {
  count: number
  /** The newest few titles. The first one's artwork fills the screen. */
  titles: Title[]
  likes: number
  comments: number
  latest: { person: Friend; text: string } | null
}

export type ListsResponse = { me: Friend; matches: number; lists: ListCard[] }

export type ListItem = Title & { itemId: string; note: string | null; addedAt: string }

export type ListComment = { id: string; person: Friend; text: string; at: string; mine: boolean; canDelete: boolean }

/** One open list. */
export type ListPage = ListInfo & {
  description: string | null
  owner: Friend
  mine: boolean
  items: ListItem[]
  liked: boolean
  likedBy: Friend[]
  comments: ListComment[]
  /** Who I can share it with. Empty on other people's lists. */
  friends: Friend[]
}

export const COMMENT_MAX = 280
