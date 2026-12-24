import { expect, test, type Page } from "@playwright/test"
import { audit, noSidewaysScroll, PAGES, ready, tapTargets } from "./helpers"

for (const path of PAGES) {
  test(`${path} loads, fits the screen, has 44px targets and passes WCAG 2.2 AA`, async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", (e) => errors.push(e.message))
    await page.goto(path)
    if (path !== "/" && path !== "/how-it-works") await ready(page)
    await expect(page.locator("h1")).toHaveCount(1)
    await expect(page.getByText("Hearthward is a Boolean Works product")).toBeVisible()
    await noSidewaysScroll(page)
    await tapTargets(page)
    await audit(page)
    expect(errors).toEqual([])
  })
}

test("home states the outcome and how it was measured", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bring past clients back")
  await expect(page.getByText("Bookings through reminder links")).toBeVisible()
  await expect(page.getByText(/worked example, not a forecast/)).toBeVisible()
  await expect(page.getByRole("link", { name: "Open the demo clinic" })).toBeVisible()
})

/** The newest ledger line: a card on phones, a table row on wider screens. */
const newestLine = (page: Page) => page.locator('[aria-label="Consent ledger lines"] > li, [aria-label="Consent ledger table"] tbody tr').filter({ visible: true }).first()

/** New York's 10am comes first (9am in Austin), then Austin's own 10am batch. */
const nextSend = async (page: Page) => {
  await page.getByRole("button", { name: "Next send" }).click()
  await expect(page.getByTestId("clock")).toContainText("9:00am")
  await expect(page.getByText(/Next: .*10:00am/)).toBeVisible()
  await page.getByRole("button", { name: "Next send" }).click()
  await expect(page.getByTestId("clock")).toContainText("10:00am")
}

test("reminders send at 10am local; a STOP reply revokes consent at once and gets one confirmation", async ({ page }) => {
  await page.goto("/demo")
  await ready(page)
  await nextSend(page)
  const card = page.locator("article").filter({ hasText: "Reply STOP to opt out." }).first()
  await expect(card).toBeVisible()
  const who = (await card.locator("strong").first().innerText()).trim()
  await card.getByRole("button", { name: "Reply STOP" }).click()
  await expect(page.getByRole("status").filter({ hasText: "is an opt-out" })).toBeVisible()
  await expect(card).toContainText("You're unsubscribed and won't get more marketing texts")
  await page.goto("/consent")
  await ready(page)
  const first = newestLine(page)
  await expect(first).toContainText(who)
  await expect(first).toContainText("Text: opt-out")
  await expect(first).toContainText("STOP")
})

test("the drafted win-back previews who gets what, then launches and queues messages", async ({ page }) => {
  await page.goto("/campaigns")
  await ready(page)
  await expect(page.getByRole("heading", { name: "We miss you · March" })).toBeVisible()
  await expect(page.getByText("Draft · preview")).toBeVisible()
  await expect(page.getByRole("heading", { name: /as .* will see it/ }).first()).toBeVisible()
  await expect(page.getByText("No consent on record:").first()).toBeVisible()
  const launch = page.getByRole("button", { name: /^Launch to \d+ clients$/ })
  await launch.click()
  await expect(page.getByText(/^Launched\. \d+ messages queued/)).toBeVisible()
  await expect(page.getByText(/^Launched Mon Mar 1/)).toBeVisible()
})

test("the builder refuses a text without the STOP line", async ({ page }) => {
  await page.goto("/campaigns")
  await ready(page)
  await page.getByRole("button", { name: "New campaign" }).click()
  await page.getByLabel("Name", { exact: true }).first().fill("Test campaign")
  await page.getByLabel("Text message").fill("{clinic}: Hi {first_name}, book here: {book_link}")
  await expect(page.getByText("Every text needs the opt-out line")).toBeVisible()
  await expect(page.getByRole("button", { name: "Save draft" })).toBeDisabled()
  await page.getByLabel("Text message").fill("{clinic}: Hi {first_name}, book here: {book_link} {stop}")
  await page.getByRole("button", { name: "Save draft" }).click()
  await expect(page.getByText('"Test campaign" is saved as a draft')).toBeVisible()
})

test("a booking through a reminder's link is credited to that campaign", async ({ page }) => {
  await page.goto("/demo")
  await ready(page)
  await nextSend(page)
  await page.locator("article").filter({ hasText: "Reply STOP to opt out." }).first().getByRole("link", { name: "Open booking link" }).click()
  await expect(page.getByText("Sandbox booking page: no appointment is made")).toBeVisible()
  await page.locator("label").filter({ hasText: "Tue Mar 2, 9:00am" }).click()
  await page.getByRole("button", { name: "Confirm booking" }).click()
  await expect(page.getByText(/Credited to "Rabies due · Mar 1"/)).toBeVisible()
  await page.getByRole("link", { name: "See Results" }).click()
  await ready(page)
  const row = page.locator("tbody tr").filter({ hasText: "Rabies due · Mar 1" })
  await expect(row.locator("td").nth(4)).toHaveText("1")
})

test("the email unsubscribe link works in one click and lands in the ledger", async ({ page }) => {
  await page.goto("/demo")
  await ready(page)
  await nextSend(page)
  const email = page.locator("article").filter({ hasText: "Unsubscribe:" }).first()
  await expect(email).toBeVisible()
  await email.getByRole("link", { name: "Unsubscribe link" }).click()
  await page.getByRole("button", { name: "Unsubscribe" }).click()
  await expect(page.getByText(/is unsubscribed as of/)).toBeVisible()
  await page.getByRole("link", { name: "See the ledger" }).click()
  await ready(page)
  await expect(newestLine(page)).toContainText("Email: opt-out")
})

test("the sample CSV import maps columns, lists every rejected row, and imports the rest", async ({ page }) => {
  await page.goto("/import")
  await ready(page)
  await page.getByRole("button", { name: "Use the sample file" }).click()
  await expect(page.getByRole("heading", { name: "2. Match the columns" })).toBeVisible()
  await expect(page.getByLabel("Pet name *")).toHaveValue("5")
  const rejected = page.locator("section").filter({ has: page.getByRole("heading", { name: "3. Check, then import" }) }).locator("tbody tr")
  await expect(rejected).toHaveCount(6)
  await expect(page.getByText(/marked as SMS-consented without a date/)).toBeVisible()
  await page.getByRole("button", { name: "Import 12 pets" }).click()
  await expect(page.getByText(/Imported sample-clients\.csv: 11 new clients, 12 pets/)).toBeVisible()
  await page.goto("/clients")
  await ready(page)
  await page.getByLabel("Search").fill("Lindqvist")
  await expect(page.locator("tbody tr")).toHaveCount(1)
  await expect(page.locator("tbody tr")).toContainText("Pretzel, Wasabi")
})

test("adapters are off on the public demo, and real-send routes refuse without a token", async ({ request }) => {
  const h = await (await request.get("/api/health")).json()
  expect(h.adapters).toEqual({ sms: false, inbound: false, email: false })
  expect((await request.post("/api/send", { data: { channel: "sms", to: "+15125550101", body: "x" } })).status()).toBe(401)
  expect((await request.post("/api/twilio/inbound", { form: { Body: "STOP" } })).status()).toBe(503)
  const robots = await (await request.get("/robots.txt")).text()
  expect(robots).toContain("Disallow: /book/")
})
