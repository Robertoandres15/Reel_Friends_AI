"use client"

import { call } from "@/components/now/api"
import type { TitleInfo, TitlePage, TitleSocial } from "@/lib/title/types"

export type TitleAnswer = TitlePage | "missing"

export async function getTitle(key: string): Promise<TitleAnswer> {
  const response = await fetch(`/api/title?key=${key}`)
  if (response.status === 404) return "missing"
  if (!response.ok) throw new Error(`Title ${key} answered ${response.status}`)
  return response.json()
}

const ref = (title: TitleInfo) => ({ tmdb_id: title.tmdbId, media_type: title.mediaType })
const full = (title: TitleInfo) => ({ ...ref(title), title: title.title, poster_path: title.posterPath, release_date: title.releaseDate })
const social = (answer: Promise<{ social: TitleSocial }>) => answer.then((body) => body.social)

/** Without a list, the server picks the oldest wishlist. */
export const addTitle = (title: TitleInfo, to: { listId?: string; newList?: string } = {}) =>
  social(call("/api/title/list", "POST", { title: full(title), ...to }))
export const removeTitle = (title: TitleInfo, itemId: string) => social(call("/api/title/list", "DELETE", { title: ref(title), itemId }))
export const recommendTitle = (title: TitleInfo, note: string) => social(call("/api/title/recommend", "PUT", { title: full(title), note }))
