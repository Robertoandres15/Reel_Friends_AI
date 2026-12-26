import { unstable_cache } from "next/cache"
import sharp from "sharp"
import { readableBackground, type Rgb, shadeFor, takesInk, toHex } from "@/lib/contrast"
import { genre, runtime, seasons } from "@/lib/now/format"
import type { Suggestion } from "@/lib/now/queue"
import { type Art, type MediaType, type Title, type TitleDetails, titleKey, type Wide } from "@/lib/now/types"
import type { Season } from "@/lib/matches/episodes"
import type { Providers, TitleInfo } from "@/lib/title/types"

// Separate from lib/tmdb.ts, whose queue allows 4 requests a second and logs the API key.

const IMAGES = "https://image.tmdb.org/t/p"
const DAY = 60 * 60 * 24
const HOUSE = "#090B0E"

class TmdbError extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`TMDB ${path} answered ${status}`)
  }
}

export async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = process.env.TMDB_API_READ_ACCESS_TOKEN || process.env.TMBD_API_KEY || process.env.TMDB_API_KEY
  if (!token) throw new Error("No TMDB key is set")
  const url = new URL(`https://api.themoviedb.org/3${path}`)
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value)
  const short = !token.includes(".")
  if (short) url.searchParams.set("api_key", token)

  const response = await fetch(url, {
    headers: short ? {} : { Authorization: `Bearer ${token}` },
    next: { revalidate: DAY },
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new TmdbError(path, response.status)
  return response.json()
}

type Poster = { file_path: string; iso_639_1: string | null; width: number }

type RawProvider = { provider_name: string; display_priority: number }

export type RawDetails = {
  "watch/providers"?: { results?: { US?: { link?: string; flatrate?: RawProvider[]; free?: RawProvider[]; ads?: RawProvider[]; rent?: RawProvider[]; buy?: RawProvider[] } } }
  runtime?: number | null
  number_of_seasons?: number | null
  genres?: { name: string }[]
  poster_path?: string | null
  images?: { posters?: Poster[]; backdrops?: Poster[] }
  release_dates?: { results?: { iso_3166_1: string; release_dates: { type: number; release_date: string }[] }[] }
}

/** TMDB marks artwork that has no words on it with an empty language. */
export const textlessPoster = (raw: RawDetails) =>
  raw.images?.posters?.find((poster) => poster.iso_639_1 === null && poster.width >= 1000)?.file_path ?? null

export const textlessBackdrop = (raw: RawDetails) =>
  raw.images?.backdrops?.find((backdrop) => backdrop.iso_639_1 === null && backdrop.width >= 1280)?.file_path ?? null

export function facts(mediaType: MediaType, raw: RawDetails): string | null {
  const length = mediaType === "movie" ? runtime(raw.runtime) : seasons(raw.number_of_seasons)
  return [genre(raw.genres?.[0]?.name), length].filter(Boolean).join(", ") || null
}

const LIMITED = 2
const THEATRICAL = 3

/** Opened in US theaters within the last 45 days: the same rule as api/tmdb/now-playing-check. */
export function inTheaters(raw: RawDetails, now = Date.now()): boolean {
  const us = raw.release_dates?.results?.find((country) => country.iso_3166_1 === "US")
  return (us?.release_dates ?? []).some(({ type, release_date }) => {
    const days = (now - Date.parse(release_date)) / 86_400_000
    return (type === LIMITED || type === THEATRICAL) && days >= -2 && days <= 45
  })
}

export async function readColors(image: Buffer): Promise<{ background: string; shade: number; ink: boolean }> {
  const small = sharp(image).resize(40, 60, { fit: "fill" }).removeAlpha().toColourspace("srgb")
  const { dominant } = await small.clone().stats()
  const pixels = await small.raw().toBuffer()
  const behindText: Rgb[] = []
  // A phone crops the sides of a 2:3 image; the text sits in the upper left of what remains.
  for (let y = 0; y < 30; y++) {
    for (let x = 6; x < 28; x++) {
      const at = (y * 40 + x) * 3
      behindText.push([pixels[at], pixels[at + 1], pixels[at + 2]])
    }
  }
  // The match screen's nav and headline span the top third.
  const top: Rgb[] = []
  for (let y = 3; y < 17; y++) {
    for (let x = 4; x < 36; x++) {
      const at = (y * 40 + x) * 3
      top.push([pixels[at], pixels[at + 1], pixels[at + 2]])
    }
  }
  return {
    background: readableBackground(toHex([dominant.r, dominant.g, dominant.b])),
    shade: shadeFor(behindText),
    ink: takesInk(top),
  }
}

const colorsOf = unstable_cache(
  async (path: string) => {
    const response = await fetch(`${IMAGES}/w92${path}`, { cache: "no-store", signal: AbortSignal.timeout(6000) })
    if (!response.ok) throw new Error(`Poster answered ${response.status}`)
    return readColors(Buffer.from(await response.arrayBuffer()))
  },
  ["poster-colors-2"],
  { revalidate: DAY * 30 },
)

/** The headline sits in the upper left, and the nav above it. */
export async function readWideShade(image: Buffer): Promise<number> {
  const pixels = await sharp(image).resize(64, 36, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer()
  const behindText: Rgb[] = []
  for (let y = 0; y < 20; y++) {
    for (let x = 4; x < 46; x++) {
      const at = (y * 64 + x) * 3
      behindText.push([pixels[at], pixels[at + 1], pixels[at + 2]])
    }
  }
  return shadeFor(behindText)
}

const wideShadeOf = unstable_cache(
  async (path: string) => {
    const response = await fetch(`${IMAGES}/w300${path}`, { cache: "no-store", signal: AbortSignal.timeout(6000) })
    if (!response.ok) throw new Error(`Backdrop answered ${response.status}`)
    return readWideShade(Buffer.from(await response.arrayBuffer()))
  },
  ["backdrop-shade-1"],
  { revalidate: DAY * 30 },
)

async function wideFor(raw: RawDetails): Promise<{ wide?: Wide }> {
  const path = textlessBackdrop(raw)
  if (!isPath(path)) return {}
  const shade = await wideShadeOf(path).catch(() => null)
  return shade === null ? {} : { wide: { src: `${IMAGES}/w1280${path}`, shade } }
}

const isPath = (path: string | null | undefined): path is string => !!path && /^\/[\w-]+\.(jpg|jpeg|png|webp)$/i.test(path)

/** Never throws: without TMDB, a title still shows with the poster saved in our own lists. */
export async function titleDetails(mediaType: MediaType, tmdbId: number, savedPoster: string | null = null): Promise<TitleDetails> {
  const raw = await tmdb<RawDetails>(`/${mediaType}/${tmdbId}`, {
    append_to_response: mediaType === "movie" ? "images,release_dates" : "images",
    include_image_language: "null",
  }).catch((error: Error): RawDetails => {
    console.error(`Details for ${titleKey(mediaType, tmdbId)}:`, error.message)
    return {}
  })

  return { facts: facts(mediaType, raw), inTheaters: mediaType === "movie" && inTheaters(raw), art: await artFor(raw, savedPoster) }
}

async function artFor(raw: RawDetails, savedPoster: string | null = null): Promise<Art> {
  const [art, wide] = await Promise.all([phoneArt(raw, savedPoster), wideFor(raw)])
  return { ...art, ...wide }
}

async function phoneArt(raw: RawDetails, savedPoster: string | null): Promise<Art> {
  const tall = textlessPoster(raw)
  if (isPath(tall)) {
    const colors = await colorsOf(tall).catch(() => null)
    if (colors) return { kind: "tall", src: `${IMAGES}/w1280${tall}`, shade: colors.shade, ink: colors.ink }
  }
  const poster = raw.poster_path ?? savedPoster
  if (!isPath(poster)) return { kind: "poster", src: null, background: HOUSE }
  const colors = await colorsOf(poster).catch(() => null)
  return { kind: "poster", src: `${IMAGES}/w780${poster}`, background: colors?.background ?? HOUSE }
}

/** US services, best known first. Skips resold copies such as "Starz Apple TV Channel" and "Netflix Standard with Ads". */
export function providersOf(raw: RawDetails): Providers {
  const us = raw["watch/providers"]?.results?.US
  const names = (...groups: (RawProvider[] | undefined)[]) => {
    const all = groups.flatMap((group) => group ?? []).sort((a, b) => a.display_priority - b.display_priority)
    const names = [...new Set(all.map((provider) => provider.provider_name))]
    const own = names.filter((name) => !/ (channel|with ads)$/i.test(name.trim()))
    return own.length ? own : names
  }
  const link = us?.link?.startsWith("https://www.themoviedb.org/") ? us.link : null
  return { stream: names(us?.flatrate, us?.free, us?.ads), rent: names(us?.rent), buy: names(us?.buy), link }
}

/** "2026, 2h 08m, Mystery" */
export function longFacts(mediaType: MediaType, raw: RawDetails & Partial<RawTitle>): string | null {
  const year = (raw.release_date || raw.first_air_date)?.slice(0, 4)
  const length = mediaType === "movie" ? runtime(raw.runtime) : seasons(raw.number_of_seasons)
  return [year, length, genre(raw.genres?.[0]?.name)].filter(Boolean).join(", ") || null
}

/** Null when there is no such title. Throws when TMDB can't be reached. */
export async function titleInfo(mediaType: MediaType, tmdbId: number): Promise<TitleInfo | null> {
  try {
    const raw = await tmdb<RawDetails & RawTitle & { overview?: string }>(`/${mediaType}/${tmdbId}`, {
      append_to_response: mediaType === "movie" ? "images,release_dates,watch/providers" : "images,watch/providers",
      include_image_language: "null",
    })
    if (raw.adult) return null
    return {
      ...toTitle(mediaType, raw),
      facts: longFacts(mediaType, raw),
      overview: raw.overview?.trim() || null,
      inTheaters: mediaType === "movie" && inTheaters(raw),
      providers: providersOf(raw),
      art: await artFor(raw),
    }
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) return null
    throw error
  }
}

export type RawTitle = {
  id: number
  title?: string
  name?: string
  poster_path: string | null
  release_date?: string
  first_air_date?: string
  adult?: boolean
  vote_count?: number
  popularity?: number
}

export const toTitle = (mediaType: MediaType, raw: RawTitle): Title => ({
  key: titleKey(mediaType, raw.id),
  tmdbId: raw.id,
  mediaType,
  title: raw.title ?? raw.name ?? "",
  posterPath: raw.poster_path,
  releaseDate: raw.release_date || raw.first_air_date || null,
})

export async function suggestionsFor(mediaType: MediaType, tmdbId: number): Promise<Suggestion[]> {
  const { results } = await tmdb<{ results: RawTitle[] }>(`/${mediaType}/${tmdbId}/recommendations`)
  return results.map((raw) => ({
    ...toTitle(mediaType, raw),
    adult: raw.adult ?? false,
    votes: raw.vote_count ?? 0,
  }))
}

const NOWHERE: Providers = { stream: [], rent: [], buy: [], link: null }

/** For watching at home. Never throws: without TMDB the plan itself still shows. */
export async function homeDetails(mediaType: MediaType, tmdbId: number, savedPoster: string | null = null) {
  const raw = await tmdb<RawDetails & RawTitle>(`/${mediaType}/${tmdbId}`, {
    append_to_response: "images,watch/providers",
    include_image_language: "null",
  }).catch((error: Error) => {
    console.error(`Home details for ${titleKey(mediaType, tmdbId)}:`, error.message)
    return null
  })
  return {
    title: raw?.title ?? raw?.name ?? null,
    art: await artFor(raw ?? {}, savedPoster),
    minutes: raw?.runtime || null,
    providers: raw ? providersOf(raw) : NOWHERE,
  }
}

type RawShow = { status?: string; seasons?: { season_number: number; episode_count: number }[] }
const OVER = ["Ended", "Canceled"]

/** Season 0 holds specials, which don't count. Empty when TMDB can't be reached. */
export async function seasonsOf(tmdbId: number): Promise<{ seasons: Season[]; over: boolean }> {
  const raw = await tmdb<RawShow>(`/tv/${tmdbId}`).catch((error: Error): RawShow => {
    console.error(`Seasons of tv-${tmdbId}:`, error.message)
    return {}
  })
  return {
    seasons: (raw.seasons ?? [])
      .filter((each) => each.season_number > 0 && each.episode_count > 0)
      .map((each) => ({ season: each.season_number, episodes: each.episode_count }))
      .sort((a, b) => a.season - b.season),
    over: OVER.includes(raw.status ?? ""),
  }
}

export async function seasonDetails(tmdbId: number, season: number): Promise<{ episode: number; minutes: number | null; airDate: string | null }[]> {
  const raw = await tmdb<{ episodes?: { episode_number: number; runtime?: number | null; air_date?: string | null }[] }>(`/tv/${tmdbId}/season/${season}`).catch((error: Error) => {
    console.error(`Season ${season} of tv-${tmdbId}:`, error.message)
    return { episodes: [] }
  })
  return (raw.episodes ?? []).map((each) => ({ episode: each.episode_number, minutes: each.runtime || null, airDate: each.air_date || null }))
}
