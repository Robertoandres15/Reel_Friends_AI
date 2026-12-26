import { expect, type Page, test } from "@playwright/test"
import { offlineAssets, queue, settle, shot, signIn } from "./helpers"

const open = async (page: Page, iphone = false) => {
  await offlineAssets(page)
  await page.goto("/")
  await settle(page, iphone)
}
const full = async (page: Page, name: string) => {
  await shot(page, name)
  await page.screenshot({ path: `test-results/shots/${name}-full.png`, fullPage: true })
}

test("CW1 leads to sign-up and sign-in", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What are we watching?")
  await expect(page.getByRole("link", { name: "Start with eight saves" })).toHaveAttribute("href", "/auth/signup")
  await expect(page.getByRole("link", { name: "Start saving" })).toHaveAttribute("href", "/auth/signup")
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/auth/login")
  // Hidden until there is a real App Store address.
  await expect(page.getByText("Get the iPhone app")).toHaveCount(0)
  await full(page, "CW1")
  await page.keyboard.press("Tab")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("heading", { name: /movie night/ })).toBeInViewport()
})

for (const [width, height] of [[375, 667], [393, 852], [768, 1024], [1024, 768], [1920, 1080]])
  test(`CW1 fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page, width === 393)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    for (const link of await page.locator("a:visible").all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await full(page, `CW1-${width}`)
  })

for (const path of ["/", "/feed"])
  test(`${path} opens Now when signed in`, async ({ page }) => {
    await offlineAssets(page)
    await signIn(page)
    await page.route("**/api/now", (route) => route.fulfill({ json: queue() }))
    await page.goto(path)
    await page.waitForURL("**/now")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everyone We Know Is on the Moon")
  })
