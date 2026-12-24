/**
 * Screenshots and cover images, from a running site. Take them from the live site so links in messages show its address.
 *   BASE_URL=https://hearthward-customer-winback.vercel.app pnpm shots
 *   pnpm shots compose     (re-compose covers from existing screenshots)
 */
import { chromium, type Browser, type BrowserContextOptions, type Page } from "@playwright/test"
import { copyFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3995"
const HOST = "hearthward-customer-winback.vercel.app"
const ROOT = process.cwd()
const OUT = path.join(ROOT, "screenshots")
const UPWORK = path.join(ROOT, "upwork")

async function go(page: Page, url: string) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" })
  await page.getByRole("heading", { level: 1 }).first().waitFor()
  await page.waitForLoadState("networkidle").catch(() => {})
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
}
const ready = (page: Page) => page.getByRole("button", { name: "+1 hour" }).first().waitFor({ state: "visible" }).then(() => page.waitForFunction(() => !document.querySelector(".clock button[disabled]:not(:last-child)")))
const shot = async (page: Page, name: string) => { await page.mouse.move(0, 0); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log("  ✓", name) }
async function scrollTo(page: Page, selector: string, offset = 24) {
  await page.locator(selector).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), offset)
  await page.waitForTimeout(300)
}
async function reset(page: Page) {
  await go(page, "/demo")
  await ready(page)
  await page.getByRole("button", { name: "Reset the demo" }).click()
}
/** Send New York's 10am and Austin's 10am batch, then reply STOP as the first texted client in Austin. */
async function sendAndStop(page: Page) {
  await page.getByRole("button", { name: "Next send" }).click()
  await page.getByTestId("clock").filter({ hasText: "9:00am" }).waitFor()
  await page.getByRole("button", { name: "Next send" }).click()
  await page.getByTestId("clock").filter({ hasText: "10:00am" }).waitFor()
  const card = page.locator("article").filter({ hasText: "Reply STOP to opt out." }).first()
  await card.getByRole("button", { name: "Reply STOP" }).click()
  await card.getByText("You're unsubscribed").waitFor()
}

async function desktop(browser: Browser) {
  console.log("desktop")
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })
  const page = await ctx.newPage()
  await go(page, "/")
  await shot(page, "desktop-home")
  await reset(page)
  await scrollTo(page, "#queue-h", 110)
  await shot(page, "desktop-queue")
  await sendAndStop(page)
  await scrollTo(page, "#outbox-h", 150)
  await shot(page, "desktop-outbox-stop")
  await go(page, "/consent")
  await ready(page)
  await shot(page, "desktop-consent")
  await go(page, "/campaigns")
  await ready(page)
  await scrollTo(page, "#campaign-detail", 84)
  await shot(page, "desktop-campaign-preview")
  await page.getByRole("button", { name: "New campaign" }).click()
  await page.getByLabel("Name", { exact: true }).first().fill("Dental checks · March")
  await page.getByLabel("Text message").fill("{clinic}: Hi {first_name}, {pet_names} is due a dental check. Book here: {book_link}")
  await scrollTo(page, "#c-sms", 260)
  await shot(page, "desktop-builder-check")
  await go(page, "/import")
  await ready(page)
  await page.getByRole("button", { name: "Use the sample file" }).click()
  await scrollTo(page, "#step3", 84)
  await shot(page, "desktop-import")
  await reset(page)
  await go(page, "/results")
  await ready(page)
  await shot(page, "desktop-results")
  await ctx.close()
}

const phoneCtx: BrowserContextOptions = {
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
}

async function mobile(browser: Browser) {
  console.log("mobile")
  const ctx = await browser.newContext(phoneCtx)
  const page = await ctx.newPage()
  await go(page, "/")
  await shot(page, "mobile-home")
  await reset(page)
  await sendAndStop(page)
  await scrollTo(page, "#outbox-h", 150)
  await shot(page, "mobile-outbox-stop")
  await go(page, "/consent")
  await ready(page)
  await scrollTo(page, '[aria-label="Consent ledger lines"]', 150)
  await shot(page, "mobile-consent")
  await go(page, "/campaigns")
  await ready(page)
  await scrollTo(page, "#campaign-detail", 150)
  await shot(page, "mobile-campaign-preview")
  await reset(page)
  await ctx.close()
}

async function compose(browser: Browser) {
  console.log("compose")
  const html = pathToFileURL(path.join(ROOT, "scripts", "cover.html")).href
  const frame = (shot: string, code: string, title: string, sub: string, out: string, url: string) =>
    ({ mode: "frame", out: path.join(UPWORK, out), w: 1600, h: 1200, q: { shot, code, title, sub, url: `${HOST}${url}` } })
  const jobs: { mode: string; out: string; w: number; h: number; q?: Record<string, string> }[] = [
    { mode: "cover", out: path.join(OUT, "cover.png"), w: 1600, h: 1200 },
    { mode: "og", out: path.join(ROOT, "public", "og.png"), w: 1200, h: 630 },
    frame("desktop-campaign-preview", "02", "See exactly who gets what, and when, before anything sends",
      "Each client in the segment, the channel their consent allows, the send time in their own timezone, and who is held back and why. Sample clinic, simulated data.", "02-preview.png", "/campaigns"),
    frame("desktop-outbox-stop", "03", "STOP works the moment it arrives",
      "Text consent is revoked in the ledger at once, anything queued for that client is cancelled, and one plain confirmation goes back. Sandbox outbox: nothing is sent.", "03-stop.png", "/demo"),
    frame("desktop-consent", "04", "A consent ledger with the exact words, per client and channel",
      "Where consent was given, when, and the wording they agreed to. Texts need signed written consent; email needs an opt-in or soft opt-in. The newest line decides.", "04-ledger.png", "/consent"),
    frame("desktop-import", "05", "Import from any export, with every bad row listed and its reason",
      "Columns are matched automatically and can be changed. Rows with bad numbers, dates or species stay out and stay listed. The file never leaves the browser.", "05-import.png", "/import"),
    { mode: "phones", out: path.join(UPWORK, "06-mobile.png"), w: 1600, h: 1200,
      q: { shots: "mobile-outbox-stop,mobile-campaign-preview,mobile-consent", code: "06", title: "Works on the front-desk phone too",
        sub: "The outbox, the campaign preview and the consent ledger at 390px, with 44px tap targets and no sideways scrolling." } },
    frame("desktop-results", "07", "Bookings credited to the campaign whose link was used",
      "Only bookings made through a message's own link within 30 days count, so results are a floor. Simulated responses at stated rates, labelled on the page: not a client result.", "07-results.png", "/results"),
  ]
  for (const job of jobs) {
    const ctx = await browser.newContext({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.goto(`${html}?${new URLSearchParams({ mode: job.mode, ...(job.q ?? {}) })}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every((i) => i.complete))
    await page.waitForTimeout(500)
    await page.screenshot({ path: job.out })
    await ctx.close()
    console.log("  ✓", path.relative(ROOT, job.out))
  }
  await copyFile(path.join(OUT, "cover.png"), path.join(UPWORK, "01-cover.png"))
}

async function main() {
  const only = process.argv[2]
  await mkdir(OUT, { recursive: true })
  await mkdir(UPWORK, { recursive: true })
  const browser = await chromium.launch()
  if (!only || only === "screens") { await desktop(browser); await mobile(browser) }
  if (!only || only === "compose") await compose(browser)
  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })
