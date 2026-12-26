const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "")
const text = (value: string) => value.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n")

/** Calendar files allow 75 bytes a line; longer ones continue after a space. */
function fold(line: string): string {
  const lines: string[] = []
  let current = ""
  for (const char of line) {
    if (Buffer.byteLength(current + char) > (lines.length ? 74 : 75)) {
      lines.push(current)
      current = ""
    }
    current += char
  }
  return [...lines, current].join("\r\n ")
}

/** One event. The same `id` replaces an earlier copy in most calendars. */
export function calendarFile({ id, title, startsAt, minutes }: { id: string; title: string; startsAt: Date; minutes: number }, now = new Date()): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Castd//Night at home//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${id}@castd`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(startsAt)}`, `DTEND:${stamp(new Date(startsAt.getTime() + minutes * 60_000))}`,
    `SUMMARY:${text(title)}`, "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n")
}
