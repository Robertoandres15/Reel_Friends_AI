import { expect, test } from "@playwright/test"
import { offlineAssets, settle, shot } from "./helpers"

for (const show of ["loading", "empty", "error", "people"]) {
  test(`${show} screen`, async ({ page }) => {
    await offlineAssets(page)
    await page.goto(`/dev.preview?show=${show}&initials`)
    await settle(page)
    if (show === "people") await expect(page.getByRole("img", { name: "Broken Photo" })).toHaveText("BP")
    await shot(page, show)
  })
}
