// @vitest-environment node
import { NextRequest } from "next/server"
import { beforeEach, expect, it, vi } from "vitest"
import { POST } from "@/app/api/me/delete/route"

const ME = "00000000-0000-4000-8000-000000000001"
const fake = vi.hoisted(() => ({ user: null as { id: string; email: string } | null, signIn: vi.fn(), remove: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: fake.user } }) } }) }))
vi.mock("@/lib/supabase/admin", () => ({ requireAdminClient: () => ({}) }))
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { signInWithPassword: fake.signIn } }) }))
vi.mock("@/lib/account/delete", async (original) => ({ ...(await original<object>()), deleteAccount: fake.remove }))

const send = (body: unknown) => POST(new NextRequest("http://localhost/api/me/delete", { method: "POST", body: JSON.stringify(body) })).then(({ status }) => status)
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  fake.user = { id: ME, email: "you@castd.test" }
  fake.signIn.mockReset().mockResolvedValue({ error: null })
  fake.remove.mockReset().mockResolvedValue(undefined)
})

it("deletes only the person signed in, whatever else is sent", async () => {
  expect(await send({ password: "made-up", id: "someone-else", email: "other@castd.test" })).toBe(200)
  expect(fake.signIn).toHaveBeenCalledWith({ email: "you@castd.test", password: "made-up" })
  expect(fake.remove.mock.calls.map(([, who]) => who)).toEqual([ME])
})

it("deletes nothing without the right password, a sign-in or an answer", async () => {
  fake.signIn.mockResolvedValueOnce({ error: { code: "invalid_credentials" } })
  expect(await send({ password: "wrong" })).toBe(403)
  fake.signIn.mockResolvedValueOnce({ error: { code: "over_request_rate_limit" } })
  expect(await send({ password: "made-up" })).toBe(500)
  expect(await send({})).toBe(400)
  fake.user = null
  expect(await send({ password: "made-up" })).toBe(401)
  expect(fake.remove).not.toHaveBeenCalled()
})
