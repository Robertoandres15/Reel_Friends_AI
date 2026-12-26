"use client"

import type { Art, NowResponse, SaveResult, Title, TitleDetails } from "@/lib/now/types"
import { HOUSE_ART } from "./house"

export class SignedOutError extends Error {}
export class AnswerError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export async function call<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 401) throw new SignedOutError()
  if (!response.ok) throw new AnswerError(`${method} ${url} answered ${response.status}`, response.status)
  return response.json()
}

const DECISION = "/api/now/decision"
const ref = (item: Title) => ({ tmdb_id: item.tmdbId, media_type: item.mediaType })

export const getNow = () => call<NowResponse>("/api/now")

export const getDetails = (keys: string[]) =>
  call<{ details: Record<string, TitleDetails> }>(`/api/titles?keys=${keys.join(",")}`).then((answer) => answer.details)

export const sendSkip = (item: Title) => call<{ ok: true }>(DECISION, "POST", { action: "skip", title: ref(item) })

export const sendSave = (item: Title) =>
  call<SaveResult>(DECISION, "POST", {
    action: "save",
    title: { ...ref(item), title: item.title, poster_path: item.posterPath, release_date: item.releaseDate },
  })

export const undoSkip = (item: Title) => call(DECISION, "DELETE", { action: "skip", title: ref(item) })

export const undoSave = (saved: SaveResult) =>
  call(DECISION, "DELETE", { action: "save", itemId: saved.itemId, noticeIds: saved.noticeIds })

export const moveSave = (itemId: string, listId: string) => call(DECISION, "PATCH", { itemId, listId })

export { HOUSE_ART }

/** What to show when details can't be loaded: the poster saved in our own lists. */
export function plainDetails(title: Title): TitleDetails {
  const src = title.posterPath && `https://image.tmdb.org/t/p/w780${title.posterPath}`
  return { facts: null, inTheaters: false, art: { ...HOUSE_ART, src } as Art }
}

export const titleHref = (item: { mediaType: string; tmdbId: number }) => `/explore/${item.mediaType}?id=${item.tmdbId}`
