import type { Friend } from "./types"

export function runtime(minutes: number | null | undefined): string | null {
  if (!minutes || minutes < 1) return null
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${String(rest).padStart(2, "0")}m`
}

export const seasons = (count: number | null | undefined) =>
  !count || count < 1 ? null : count === 1 ? "1 season" : `${count} seasons`

export const genre = (name: string | undefined) => (name === "Science Fiction" ? "Sci-fi" : name)

export function recommendedBy(friends: Friend[]): string {
  const [first, second] = friends
  if (friends.length === 1) return `${first.name} recommends it`
  if (friends.length === 2) return `${first.name} and ${second.name} recommend it`
  return `${first.name} and ${friends.length - 1} others recommend it`
}

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
