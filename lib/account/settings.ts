/** The answers people can change in Settings. Saved together, as before. */
export const SERVICES = ["Disney+", "Hulu", "Netflix", "Max", "Prime Video", "Apple TV", "Peacock", "Paramount+", "YouTube TV"]
export const MOVIE_GENRES = ["Drama", "Horror", "Comedy", "Crime", "Historical", "Thriller", "Sci-fi", "Action/Adventure", "Anime"]
export const SERIES_GENRES = ["Drama", "Horror", "Comedy", "Reality TV", "Crime", "Docuseries", "Mini series", "Historical", "Thriller", "Sci-fi", "Action/Adventure", "Anime"]
export const THEATERS = [["yes", "Yes!"], ["sometimes", "Sometimes"], ["no", "Not really"]] as const
export const COMPANY = [["friends-family", "With friends and family"], ["alone", "Alone"], ["significant-other", "With significant other"]] as const

const text = (value: unknown) => String(value || "")
const list = (value: unknown): string[] => (Array.isArray(value) ? [...value] : [])

export const toValues = (row: Record<string, unknown>) => ({
  display_name: text(row.display_name),
  bio: text(row.bio),
  avatar_url: text(row.avatar_url),
  city: text(row.city),
  state: text(row.state),
  zip_code: text(row.zip_code),
  phone_number: text(row.phone_number),
  streaming_services: list(row.streaming_services),
  likes_theaters: text(row.likes_theaters),
  theater_companion: text(row.theater_companion),
  likes_series: text(row.likes_series),
  preferred_series_genres: list(row.preferred_series_genres),
  preferred_movie_genres: list(row.preferred_movie_genres),
})
export type SettingsValues = ReturnType<typeof toValues>

export const cleanState = (typed: string) => typed.toUpperCase().slice(0, 2)
export const cleanZip = (typed: string) => typed.replace(/\D/g, "").slice(0, 5)
export const cleanPhone = (typed: string) => typed.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3")
export const toggled = (all: string[], one: string) => (all.includes(one) ? all.filter((each) => each !== one) : [...all, one])
