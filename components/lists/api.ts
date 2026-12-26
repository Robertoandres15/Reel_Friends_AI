"use client"

import { call } from "@/components/now/api"
import type { ListItem, ListPage, ListsResponse, ListType } from "@/lib/lists/types"

const page = (answer: Promise<{ list: ListPage }>) => answer.then((body) => body.list)

export const listHref = (id: string, open?: "comments") => `/lists/detail?id=${id}${open ? `&open=${open}` : ""}`

export const getLists = () => call<ListsResponse>("/api/list")

export async function getList(id: string): Promise<ListPage | "missing"> {
  const response = await fetch(`/api/list?id=${encodeURIComponent(id)}`)
  if (response.status === 404) return "missing"
  // Anything else goes through the usual handling, including signed out.
  if (!response.ok) return page(call(`/api/list?id=${encodeURIComponent(id)}`))
  return (await response.json()).list
}

export const createList = (list: { name: string; type: ListType; isPublic: boolean }) => call<{ id: string }>("/api/list", "POST", list)
export const changeList = (listId: string, change: { name: string; isPublic: boolean }) => page(call("/api/list", "PATCH", { listId, ...change }))
export const deleteList = (listId: string) => call("/api/list", "DELETE", { listId })

export const likeList = (listId: string, liked: boolean) => page(call("/api/list/like", "PUT", { listId, liked }))
export const addComment = (listId: string, text: string) => page(call("/api/list/comment", "POST", { listId, text }))
export const removeComment = (listId: string, commentId: string) => page(call("/api/list/comment", "DELETE", { listId, commentId }))
export const shareList = (listId: string, people: string[]) => call("/api/list/share", "POST", { listId, people })

export const removeItem = (listId: string, itemId: string) => page(call("/api/list/item", "DELETE", { listId, itemId }))
export const restoreItem = (listId: string, item: ListItem) =>
  page(
    call("/api/list/item", "POST", {
      listId,
      title: { tmdb_id: item.tmdbId, media_type: item.mediaType, title: item.title, poster_path: item.posterPath, release_date: item.releaseDate },
      note: item.note,
      addedAt: item.addedAt,
    }),
  )
