import type { MediaType } from "@/lib/now/types"

/** TMDB numbers movie and series genres differently, and some exist for only one of them. */
export const GENRES: Record<string, { label: string; movie?: string; tv?: string }> = {
  action: { label: "Action and adventure", movie: "28|12", tv: "10759" },
  animation: { label: "Animation", movie: "16", tv: "16" },
  comedy: { label: "Comedy", movie: "35", tv: "35" },
  crime: { label: "Crime", movie: "80", tv: "80" },
  documentary: { label: "Documentary", movie: "99", tv: "99" },
  drama: { label: "Drama", movie: "18", tv: "18" },
  family: { label: "Family", movie: "10751", tv: "10751|10762" },
  fantasy: { label: "Fantasy", movie: "14", tv: "10765" },
  history: { label: "History", movie: "36" },
  horror: { label: "Horror", movie: "27" },
  music: { label: "Music", movie: "10402" },
  mystery: { label: "Mystery", movie: "9648", tv: "9648" },
  reality: { label: "Reality", tv: "10764" },
  romance: { label: "Romance", movie: "10749", tv: "10766" },
  scifi: { label: "Sci-fi", movie: "878", tv: "10765" },
  thriller: { label: "Thriller", movie: "53" },
  war: { label: "War", movie: "10752", tv: "10768" },
  western: { label: "Western", movie: "37", tv: "37" },
}

export const SERVICES: Record<string, string> = {
  "8": "Netflix",
  "9": "Prime Video",
  "337": "Disney+",
  "15": "Hulu",
  "350": "Apple TV+",
  "531": "Paramount+",
  "387": "Peacock",
  "283": "Crunchyroll",
  "1899": "HBO Max",
}

export const LANGUAGES: Record<string, string> = { en: "English", es: "Spanish", fr: "French", hi: "Hindi", ja: "Japanese", ko: "Korean" }

/** TMDB's News and Talk. Nobody plans a night around them, but they crowd the popular series. Search still finds them. */
export const LEFT_OUT = [10763, 10767]

export const TYPES = { movie: "Movies", tv: "Series" }
export const WHEN = { theaters: "In theaters", soon: "Coming soon" }
export const LENGTHS = { short: "Under 90 minutes", medium: "90 minutes to 2 hours", long: "Over 2 hours" }
export const SORTS = { popular: "Most popular", newest: "Newest", rated: "Highest rated" }

export const FILTER_KEYS = ["type", "genre", "service", "when", "year", "length", "language", "sort"] as const
export type FilterKey = (typeof FILTER_KEYS)[number]
export type Filters = Partial<Record<FilterKey, string>>

const allowed: Record<FilterKey, (value: string) => boolean> = {
  type: (value) => value in TYPES,
  genre: (value) => value in GENRES,
  service: (value) => value in SERVICES,
  when: (value) => value in WHEN,
  year: (value) => /^(19|20)\d\d$/.test(value),
  length: (value) => value in LENGTHS,
  language: (value) => value in LANGUAGES,
  sort: (value) => value in SORTS,
}

/** Ignores anything unknown, so an old or edited link still works. */
export function readFilters(params: URLSearchParams): Filters {
  const filters: Filters = {}
  for (const key of FILTER_KEYS) {
    const value = params.get(key)
    if (value && allowed[key](value)) filters[key] = value
  }
  return filters
}

export function describeFilters(filters: Filters): string {
  const words = [
    filters.sort && filters.sort !== "popular" && SORTS[filters.sort as keyof typeof SORTS],
    filters.type && TYPES[filters.type as keyof typeof TYPES],
    filters.genre && GENRES[filters.genre].label,
    filters.service && SERVICES[filters.service],
    filters.when && WHEN[filters.when as keyof typeof WHEN],
    filters.year,
    filters.length && LENGTHS[filters.length as keyof typeof LENGTHS],
    filters.language && `In ${LANGUAGES[filters.language]}`,
  ].filter(Boolean)
  return words.join(", ") || "Popular now"
}

const day = (now: Date, offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10)

/** What to ask TMDB, or null when this kind of title can't fit the filters. */
export function discoverParams(mediaType: MediaType, filters: Filters, page: number, now = new Date()): Record<string, string> | null {
  if (filters.type && filters.type !== mediaType) return null
  const movie = mediaType === "movie"
  // Series don't open in theaters, and TMDB rarely knows their episode length.
  if (!movie && (filters.when === "theaters" || filters.length)) return null
  const genres = filters.genre && GENRES[filters.genre][mediaType]
  if (filters.genre && !genres) return null

  const date = movie ? "primary_release_date" : "first_air_date"
  const params: Record<string, string> = { page: String(page), include_adult: "false" }
  if (genres) params.with_genres = genres
  if (!movie) params.without_genres = LEFT_OUT.join(",")
  if (filters.language) params.with_original_language = filters.language
  if (filters.year) params[movie ? "primary_release_year" : "first_air_date_year"] = filters.year
  if (filters.service) Object.assign(params, { with_watch_providers: filters.service, watch_region: "US" })
  if (filters.length === "short") params["with_runtime.lte"] = "89"
  if (filters.length === "medium") Object.assign(params, { "with_runtime.gte": "90", "with_runtime.lte": "120" })
  if (filters.length === "long") params["with_runtime.gte"] = "121"

  if (filters.when === "theaters") {
    Object.assign(params, { region: "US", with_release_type: "2|3", "release_date.gte": day(now, -45), "release_date.lte": day(now, 0) })
  } else if (filters.when === "soon") {
    params[`${date}.gte`] = day(now, 1)
    params[`${date}.lte`] = day(now, 180)
    if (movie) Object.assign(params, { region: "US" })
  }

  params.sort_by = "popularity.desc"
  if (filters.sort === "newest") {
    params.sort_by = `${date}.desc`
    // Without these, "newest" is mostly unreleased titles nobody has heard of.
    if (filters.when !== "soon") Object.assign(params, { [`${date}.lte`]: day(now, 0), "vote_count.gte": "10" })
  }
  if (filters.sort === "rated") Object.assign(params, { sort_by: "vote_average.desc", "vote_count.gte": "200" })
  return params
}
