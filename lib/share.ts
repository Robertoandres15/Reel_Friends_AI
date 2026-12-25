import { Share } from "@capacitor/share"
import { API_BASE_URL } from "@/lib/capacitor"

export type ShareResult = "shared" | "copied" | "cancelled" | "failed"

const isCancellation = (error: unknown) =>
  error instanceof Error && (error.name === "AbortError" || /cancell?ed/i.test(error.message))

/**
 * Opens the system share sheet for a movie or TV show, or copies the link
 * where there is no share sheet (e.g. some desktop browsers).
 */
export async function shareTitle(type: "movie" | "tv", id: number, title: string): Promise<ShareResult> {
  // Always use the public site: in the native app window.location is
  // capacitor://localhost, which nobody else can open.
  const url = `${API_BASE_URL}/explore/${type}?id=${id}`

  try {
    const { value: canShare } = await Share.canShare()
    if (canShare) {
      await Share.share({ title, text: `Check out ${title} on Castd`, url, dialogTitle: `Share ${title}` })
      return "shared"
    }
  } catch (error) {
    if (isCancellation(error)) return "cancelled"
    console.error("Share sheet failed, copying link instead:", error)
  }

  try {
    await navigator.clipboard.writeText(url)
    return "copied"
  } catch (error) {
    console.error("Failed to copy share link:", error)
    return "failed"
  }
}
