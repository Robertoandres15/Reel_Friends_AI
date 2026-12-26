import { z } from "zod"
import { newTitle } from "@/lib/title/schema"
import { LIST_NAME_MAX } from "@/lib/title/types"
import { COMMENT_MAX } from "./types"

const listId = z.string().uuid()
const isPublic = z.boolean()

export const newList = z.object({ name: z.string().trim().min(1).max(LIST_NAME_MAX), type: z.enum(["wishlist", "recommendations"]), isPublic })
// Older names can be longer than new ones may be, and must still be saveable.
export const listChange = z.object({ listId, name: z.string().trim().min(1).max(500), isPublic })
export const listRef = z.object({ listId })
export const like = z.object({ listId, liked: z.boolean() })
export const comment = z.object({ listId, text: z.string().trim().min(1).max(COMMENT_MAX) })
export const commentRef = z.object({ listId, commentId: z.string().uuid() })
export const share = z.object({ listId, people: z.array(z.string().uuid()).min(1).max(500) })
export const itemRef = z.object({ listId, itemId: z.string().uuid() })
export const oldItem = z.object({ listId, title: newTitle, note: z.string().max(2000).nullable(), addedAt: z.string().datetime({ offset: true }) })
