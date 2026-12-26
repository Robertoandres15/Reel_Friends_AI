import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"

type Listener = (event: object) => void

function worker() {
  const listeners: Record<string, Listener> = {}
  const self = { addEventListener: (name: string, run: Listener) => (listeners[name] = run), location: { origin: "https://castd.test" }, skipWaiting() {} }
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, console, caches: { match: async () => "kept", open: async () => ({ put() {} }) }, fetch: async () => "fresh" })
  /** True when the worker steps in; otherwise the browser asks the network itself. */
  return (url: string, mode = "cors", method = "GET") => {
    let answered = false
    listeners.fetch({ request: { url, mode, method }, respondWith: () => (answered = true) })
    return answered
  }
}

describe("the website's cache", () => {
  it("never keeps answers that change", () => {
    const steps = worker()
    expect(steps("https://db.supabase.test/rest/v1/lists?select=*")).toBe(false)
    expect(steps("https://castd.test/api/lists")).toBe(false)
    expect(steps("https://castd.test/lists?_rsc=1")).toBe(false)
    expect(steps("https://castd.test/_next/static/a.js", "cors", "POST")).toBe(false)
  })
  it("keeps pages and built files for offline", () => {
    const steps = worker()
    expect(steps("https://castd.test/lists", "navigate")).toBe(true)
    expect(steps("https://castd.test/_next/static/a.js")).toBe(true)
  })
})
