import { FIRST_SAVES } from "@/lib/config"
import { numberWord } from "@/lib/matches/words"

export function savedLine(saved: number): string {
  if (saved === 0) return `Save ${numberWord(FIRST_SAVES).toLowerCase()} and we can start matching.`
  const left = FIRST_SAVES - saved
  return left > 0 ? `${saved} saved. ${numberWord(left)} more and we can start matching.` : `${saved} saved.`
}
