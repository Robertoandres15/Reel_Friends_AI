import { plural } from "@/lib/now/format"
import type { ListInfo } from "./types"

const KIND = { wishlist: "wishlist", recommendations: "recommendations" }

export const titleCount = (count: number) => plural(count, "title", "titles")

/** "Public wishlist, 14 titles", or "Dev’s wishlist, 14 titles" on someone else's. */
export function listLine(list: ListInfo, count: number, owner?: string): string {
  const whose = owner ? `${owner}’s` : list.isPublic ? "Public" : "Private"
  return `${whose} ${KIND[list.type]}, ${titleCount(count)}`
}

/** "Next: Date night, no crying. Private, 9 titles" */
export const nextLine = (list: ListInfo, count: number) =>
  `Next: ${list.name.replace(/[.\s]+$/, "")}. ${list.isPublic ? "Public" : "Private"}, ${titleCount(count)}`
