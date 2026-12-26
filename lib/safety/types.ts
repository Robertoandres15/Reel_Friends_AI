import type { Friend } from "@/lib/now/types"

export const REASONS = {
  harassment: "Bullying or harassment",
  hate: "Hate speech",
  sexual: "Sexual content",
  violence: "Violence or threats",
  spam: "Spam or a scam",
  other: "Something else",
} as const
export type Reason = keyof typeof REASONS

/** What is being reported. `id` is the person, the comment or the list. */
export type Subject = { kind: "person" | "comment" | "list"; id: string }
export type BlockedResponse = { people: Friend[] }
