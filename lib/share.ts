import { Share } from "@capacitor/share"
import { API_BASE_URL } from "@/lib/capacitor"

export type ShareResult = "shared" | "copied" | "cancelled" | "failed"

const isCancellation = (error: unknown) =>
  error instanceof Error && (error.name === "AbortError" || /cancell?ed/i.test(error.message))

type Shared = { title: string; text: string; url: string; dialogTitle: string }

/** Opens the system share sheet, or copies the link where there is none (e.g. some desktop browsers). */
async function share({ title, text, url, dialogTitle }: Shared, copied = url): Promise<ShareResult> {
  try {
    const { value: canShare } = await Share.canShare()
    if (canShare) {
      await Share.share({ title, text, url, dialogTitle })
      return "shared"
    }
  } catch (error) {
    if (isCancellation(error)) return "cancelled"
    console.error("Share sheet failed, copying link instead:", error)
  }

  try {
    await navigator.clipboard.writeText(copied)
    return "copied"
  } catch (error) {
    console.error("Failed to copy share link:", error)
    return "failed"
  }
}

// Links always use the public site: in the native app window.location is
// capacitor://localhost, which nobody else can open.
export const shareTitle = (type: "movie" | "tv", id: number, title: string) =>
  share({ title, text: `Check out ${title} on Castd`, url: `${API_BASE_URL}/explore/${type}?id=${id}`, dialogTitle: `Share ${title}` })

export const inviteUrl = (code: string) => `${API_BASE_URL}/invite?code=${code}`

const INVITE = "Join me on Castd. Save what you want to watch, and when we both save the same thing, we get the match."

export const shareInvite = (code: string) =>
  share({ title: "Join me on Castd", text: INVITE, url: inviteUrl(code), dialogTitle: "Invite a friend" }, `${INVITE} ${inviteUrl(code)}`)
