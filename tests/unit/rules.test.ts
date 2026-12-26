import { describe, expect, it } from "vitest"
import { INITIAL_COLORS, initials } from "@/components/castd/person"
import { FIRST_SAVES, MATCH_THRESHOLD } from "@/lib/config"
import { contrast, readableBackground } from "@/lib/contrast"
import { countFriends, friendIds } from "@/lib/friends"
import { canStartSwipe, readSwipe } from "@/lib/swipe"

it("keeps the product numbers from the brief", () => {
  expect([MATCH_THRESHOLD, FIRST_SAVES]).toEqual([2, 8])
})

describe("friends", () => {
  it("counts friendships whoever sent the request", () => {
    const sent = Array.from({ length: 2 }, (_, i) => ({ user_id: "me", friend_id: `s${i}` }))
    const received = Array.from({ length: 17 }, (_, i) => ({ user_id: `r${i}`, friend_id: "me" }))
    expect(friendIds([...sent, ...received], "me")).toHaveLength(19)
  })
  it("counts a person once", () => {
    expect(friendIds([{ user_id: "me", friend_id: "a" }, { user_id: "a", friend_id: "me" }], "me")).toEqual(["a"])
  })
  it("reports a failed read instead of showing 0", async () => {
    const query = { select: () => query, eq: () => query, or: async () => ({ data: null, error: new Error("down") }) }
    await expect(countFriends({ from: () => query } as never, "me")).rejects.toThrow("down")
  })
})

describe("swipes", () => {
  it("leaves the left 24px to the back gesture", () => {
    expect(canStartSwipe(23)).toBe(false)
    expect(canStartSwipe(24)).toBe(true)
  })
  it.each([
    [-120, 10, 400, "left"],
    [120, 10, 400, "right"],
    [10, -120, 400, "up"],
    [40, 0, 50, "right"], // quick flick
    [40, 0, 400, null],
    [0, 150, 200, "down"],
  ])("reads %i,%i in %ims as %s", (dx, dy, ms, expected) => {
    expect(readSwipe(dx, dy, ms)).toBe(expected)
  })
})

describe("contrast", () => {
  it("passes for every token pair used for text", () => {
    for (const [text, background] of [["#FFE2A8", "#090B0E"], ["#090B0E", "#FFE2A8"], ["#D5D8DC", "#090B0E"], ["#C3C7CD", "#12151A"]]) {
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
    }
    for (const color of INITIAL_COLORS) expect(contrast("#FFFFFF", color)).toBeGreaterThanOrEqual(4.5)
  })
  it("passes over the shade used on pure white artwork", () => {
    // 65% house black over white, as in Stage.
    const shaded = `#${[9, 11, 14].map((c) => Math.round(c * 0.65 + 255 * 0.35).toString(16).padStart(2, "0")).join("")}`
    expect(contrast("#FFFFFF", shaded)).toBeGreaterThanOrEqual(4.5)
    expect(contrast("#FFE2A8", shaded)).toBeGreaterThanOrEqual(4.5)
  })
  it("darkens bright poster colors and leaves dark ones alone", () => {
    expect(contrast("#C3C7CD", readableBackground("#FFD400"))).toBeGreaterThanOrEqual(4.5)
    expect(readableBackground("#0B4636")).toBe("#0b4636")
  })
})

it("makes initials from real names", () => {
  expect(["Maya Ortiz", "Dev", "  Ana de la Cruz ", "Élodie", ""].map(initials)).toEqual(["MO", "D", "AC", "É", "?"])
})
