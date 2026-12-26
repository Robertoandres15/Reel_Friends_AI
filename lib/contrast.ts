export type Rgb = [number, number, number]

export const toHex = (rgb: Rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`

const parse = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

export const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast between two #rrggbb colors, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(parse(a)), luminance(parse(b))].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Darkens a poster color until `text` is readable on it. */
export function readableBackground(color: string, text = "#C3C7CD", ratio = 4.5): string {
  let rgb = parse(color)
  const hex = () => toHex(rgb)
  while (contrast(hex(), text) < ratio && rgb.some((c) => c > 0)) {
    rgb = rgb.map((c) => Math.floor(c * 0.94)) as Rgb
  }
  return hex()
}

const HOUSE: Rgb = [9, 11, 14]
const LAMP = "#FFE2A8"
export const MAX_SHADE = 0.65

/**
 * How much house black to lay over artwork so small text stays readable, from 0
 * (dark artwork, untouched) to MAX_SHADE (pure white). `pixels` are the ones behind the text.
 */
export function shadeFor(pixels: Rgb[]): number {
  if (pixels.length === 0) return MAX_SHADE
  const sorted = [...pixels].sort((a, b) => luminance(a) - luminance(b))
  const bright = sorted[Math.floor((sorted.length - 1) * 0.95)]
  for (let step = 0; step <= MAX_SHADE * 100; step += 5) {
    const shade = step / 100
    const mixed = bright.map((c, i) => c * (1 - shade) + HOUSE[i] * shade) as Rgb
    if (contrast(toHex(mixed), LAMP) >= 4.5) return shade
  }
  return MAX_SHADE
}

/** True when black text is readable on nearly all of these pixels. */
export function takesInk(pixels: Rgb[]): boolean {
  const sorted = [...pixels].sort((a, b) => luminance(a) - luminance(b))
  const dark = sorted[Math.floor(sorted.length * 0.05)]
  return !!dark && contrast(toHex(dark), toHex(HOUSE)) >= 4.5
}
