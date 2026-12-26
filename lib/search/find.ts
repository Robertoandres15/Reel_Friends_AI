import type { MediaType, Title } from "@/lib/now/types"
import { type RawTitle, tmdb, toTitle } from "@/lib/titles"
import { discoverParams, LEFT_OUT, type Filters } from "./filters"

export type Found = Title
export type PersonWorks = { id: number; heading: string; titles: Found[] }
export type SearchResponse = { titles: Found[]; people: PersonWorks[]; page: number; more: boolean }

type RawPerson = { id: number; name: string; known_for_department?: string; popularity?: number; adult?: boolean }
type RawPage<T> = { page: number; total_pages: number; results: T[] }
type Listed = RawTitle & { genre_ids?: number[] }
type Credit = RawTitle & { media_type?: string; job?: string }

/** Nicknames, pairs and misspellings TMDB doesn't understand. */
const ALIASES: Record<string, string[]> = {
  "chris nolan": ["christopher nolan"],
  "christoper nolan": ["christopher nolan"],
  "quentin tarentino": ["quentin tarantino"],
  "martin scorcese": ["martin scorsese"],
  "steven speilberg": ["steven spielberg"],
  "ridley scot": ["ridley scott"],
  "denis villanueve": ["denis villeneuve"],
  pta: ["paul thomas anderson"],
  kubrik: ["stanley kubrick"],
  "stanley kubrik": ["stanley kubrick"],
  hitchcock: ["alfred hitchcock"],
  "alfred hitchock": ["alfred hitchcock"],
  "coen brothers": ["joel coen"],
  "russo brothers": ["anthony russo"],
  wachowski: ["lana wachowski"],
  wachowskis: ["lana wachowski"],
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

/** TMDB answers a title search with loosely related people, so every word must be in the name. */
export function pickPerson(query: string, people: RawPerson[]): RawPerson | undefined {
  const words = plain(query).split(/\s+/)
  return people
    .filter((person) => !person.adult && words.every((word) => plain(person.name).split(/[\s-]+/).some((part) => part.startsWith(word))))
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))[0]
}

const unique = (titles: Found[]) => [...new Map(titles.map((title) => [title.key, title])).values()]
const popularFirst = (a: RawTitle, b: RawTitle) => (b.popularity ?? 0) - (a.popularity ?? 0)
const isType = (value: string | undefined): value is MediaType => value === "movie" || value === "tv"

async function worksOf(person: RawPerson): Promise<PersonWorks[]> {
  const credits = await tmdb<{ cast?: Credit[]; crew?: Credit[] }>(`/person/${person.id}/combined_credits`)
  const directs = person.known_for_department === "Directing"
  const work = directs ? (credits.crew ?? []).filter((credit) => credit.job === "Director") : (credits.cast ?? [])
  const titles = unique(
    work.filter((credit) => !credit.adult && credit.poster_path && isType(credit.media_type)).sort(popularFirst).map((credit) => toTitle(credit.media_type as MediaType, credit)),
  ).slice(0, 12)
  return titles.length ? [{ id: person.id, heading: `${directs ? "Directed by" : "With"} ${person.name}`, titles }] : []
}

export async function searchTitles(query: string, page: number): Promise<SearchResponse> {
  const name = ALIASES[plain(query)]?.[0] ?? query
  const [found, people] = await Promise.all([
    tmdb<RawPage<RawTitle & { media_type?: string }>>("/search/multi", { query, page: String(page), include_adult: "false" }),
    // People are extra: titles still show if this part fails.
    page === 1 && plain(name).length > 2
      ? tmdb<RawPage<RawPerson>>("/search/person", { query: name, include_adult: "false" })
          .then((answer) => pickPerson(name, answer.results))
          .then((person) => (person ? worksOf(person) : []))
          .catch((error: Error) => {
            console.error("Person search:", error.message)
            return []
          })
      : [],
  ])
  const titles = found.results.flatMap((raw) => (isType(raw.media_type) && !raw.adult ? [toTitle(raw.media_type, raw)] : []))
  return { titles: unique(titles), people, page, more: page < found.total_pages }
}

export async function browseTitles(filters: Filters, page: number): Promise<SearchResponse> {
  const kinds = (["movie", "tv"] as const).flatMap((mediaType) => {
    const params = discoverParams(mediaType, filters, page)
    return params ? [{ mediaType, params }] : []
  })
  const pages = await Promise.all(
    kinds.map(async ({ mediaType, params }) => {
      const answer = await tmdb<RawPage<Listed>>(`/discover/${mediaType}`, params)
      return { more: page < answer.total_pages, titles: answer.results.filter((raw) => !raw.adult && !raw.genre_ids?.some((id) => LEFT_OUT.includes(id))).map((raw) => toTitle(mediaType, raw)) }
    }),
  )
  // Movies and series take turns, because their popularity numbers can't be compared.
  const [first = [], second = []] = pages.map((each) => each.titles)
  const titles = Array.from({ length: Math.max(first.length, second.length) }, (_, i) => [first[i], second[i]])
    .flat()
    .filter(Boolean)
  return { titles, people: [], page, more: pages.some((each) => each.more) }
}

