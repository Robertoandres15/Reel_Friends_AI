/** Matches the check in the database. */
export const CODE = /^[a-z0-9]{10}$/

/** What someone sees before accepting. Shown without signing in, so only a name and photo. */
export type InvitePreview = { from: { name: string; photo: string | null }; open: boolean }

/** friends: just now. already: before this. requested: the link was used, so the sender is asked. own: my link. */
export type InviteOutcome = "friends" | "already" | "requested" | "own"
export type AcceptResponse = { outcome: InviteOutcome; name: string }
