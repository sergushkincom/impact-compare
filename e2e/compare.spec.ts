import { expect, test, type Locator } from "@playwright/test"

test("the site link unfurls as a large card", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/products\/hv-c30-089$/)

  const title = "Relative — Nordic against Meridian"
  const description =
    "Global warming is higher, water is lower. Same cubic metre, same method. Every figure is fictional."

  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title)
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", description)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact\.sergushkin\.dev\/opengraph-image/,
  )
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image")
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title)
  await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", description)
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact\.sergushkin\.dev\/opengraph-image/,
  )

  const image = await page.request.get("/opengraph-image")
  expect(image.status()).toBe(200)
  expect(image.headers()["content-type"]).toContain("image/png")
  const body = await image.body()
  expect(body.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
  expect(body.byteLength).toBeGreaterThan(8_000)
})

// Static export: the head tags are built per product, and `?with=` is read in
// the browser, so a comparison link unfurls with the site card. The pair cards
// are still built as files for every comparable pair.
test("a comparison link unfurls as the site card, pair cards stay as files", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact\.sergushkin\.dev\/opengraph-image/,
  )
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image")

  const nordic = await page.request.get("/products/hv-c30-089/with/mx-c30-441/opengraph-image")
  expect(nordic.status()).toBe(200)
  expect(nordic.headers()["content-type"]).toContain("image/png")
  const nordicBody = await nordic.body()
  expect(nordicBody.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
  expect(nordicBody.byteLength).toBeGreaterThan(8_000)

  const timber = await page.request.get("/products/hv-clt-140/with/bg-glulam/opengraph-image")
  expect(timber.status()).toBe(200)
  const timberBody = await timber.body()
  expect(timberBody.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
  expect(Buffer.compare(nordicBody, timberBody)).not.toBe(0)

  const site = await page.request.get("/opengraph-image")
  expect(Buffer.compare(nordicBody, await site.body())).not.toBe(0)

  await page.goto("/products/hv-c30-089")
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact\.sergushkin\.dev\/opengraph-image/,
  )

  await page.goto("/products/hv-c30-089?with=mx-c30-441,hv-c45-204")
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact\.sergushkin\.dev\/opengraph-image/,
  )
})

test("radar axis and absolute figures highlight together", async ({ page }) => {
  await page.goto("/products/hv-c30-089")

  const water = page.locator("#absolute-wdp")
  const waterAxis = page.locator("#radar-axis-wdp")
  const warming = page.locator("#absolute-gwp")
  const before = await warming.textContent()

  await water.hover()
  await expect(water).toHaveAttribute("data-highlighted", "true")
  await expect(waterAxis).toHaveAttribute("data-highlighted", "true")
  await expect(page.locator("#radar-axis-gwp")).not.toHaveAttribute("data-highlighted", "true")

  await waterAxis.locator("text").hover()
  await expect(water).toHaveAttribute("data-highlighted", "true")

  await page.getByRole("heading", { level: 1, name: "Nordic C30/37" }).hover()
  await expect(water).not.toHaveAttribute("data-highlighted", "true")
  await expect(waterAxis).not.toHaveAttribute("data-highlighted", "true")

  await warming.focus()
  await expect(warming).toBeFocused()
  await expect(page.locator("#radar-axis-gwp")).toHaveAttribute("data-highlighted", "true")

  await waterAxis.focus()
  await expect(waterAxis).toBeFocused()
  await expect(water).toHaveAttribute("data-highlighted", "true")
  await expect(warming).toHaveText(before ?? "")
})

test("turning an indicator off eases the radar into a new outline", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  const polygon = page.locator(".recharts-radar-polygon path").nth(1)
  await expect(polygon).toBeVisible()
  const before = await polygon.getAttribute("d")
  await page.getByRole("button", { name: "Ozone depletion" }).click()
  await expect.poll(async () => polygon.getAttribute("d")).not.toBe(before)
  await expect(page.locator(".recharts-polar-angle-axis text")).toHaveText([
    "GWP",
    "AP",
    "EP",
    "POCP",
    "ADPe",
    "ADPf",
    "WDP",
  ])
})

test("the radar outline snaps when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  const polygon = page.locator(".recharts-radar-polygon path").nth(1)
  const before = await polygon.getAttribute("d")
  await page.getByRole("button", { name: "Ozone depletion" }).click()
  await expect.poll(async () => polygon.getAttribute("d")).not.toBe(before)
  const settled = await polygon.getAttribute("d")
  await page.waitForTimeout(250)
  await expect(polygon).toHaveAttribute("d", settled ?? "")
})

test("metric highlight skips the fade when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/products/hv-c30-089")
  const duration = await page.locator("#absolute-gwp th").evaluate((el) => {
    const raw = getComputedStyle(el).transitionDuration
    const value = Number.parseFloat(raw)
    return raw.endsWith("ms") ? value : value * 1000
  })
  expect(duration).toBeLessThan(1)
})

test("the footer keeps the prototype line and links the project", async ({ page }) => {
  const disclaimer = "Relative is a design prototype. Every figure is fictional. Not affiliated with any vendor."

  async function expectPinnedFooter() {
    await expect(page.getByText(disclaimer)).toBeVisible()
    const footer = page.locator("footer")
    await expect(footer).toBeVisible()
    const nav = page.getByRole("navigation", { name: "About this project" })
    const github = nav.getByRole("link", { name: "GitHub" })
    const readme = nav.getByRole("link", { name: "README" })
    const credit = nav.getByRole("link", { name: "Built by Denys Sergushkin" })
    await expect(github).toHaveAttribute("href", "https://github.com/sergushkincom/impact-compare")
    await expect(readme).toHaveAttribute("href", "https://github.com/sergushkincom/impact-compare#readme")
    await expect(credit).toHaveAttribute("href", "https://sergushkin.dev")
    for (const link of [github, readme, credit]) {
      await expect(link).toHaveAttribute("target", "_blank")
      await expect(link).toHaveAttribute("rel", /noreferrer/)
    }
    const placement = await nav.evaluate((el) => {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      return { position: style.position, height: box.height, top: box.top }
    })
    expect(placement.position).not.toBe("fixed")
    expect(placement.position).not.toBe("sticky")
    expect(placement.height).toBeGreaterThanOrEqual(32)
    expect(placement.height).toBeLessThanOrEqual(36)
    const viewport = page.viewportSize()
    expect(viewport).not.toBeNull()
    const footerBox = await footer.boundingBox()
    const main = await page.locator("main").boundingBox()
    expect(footerBox).not.toBeNull()
    expect(main).not.toBeNull()
    expect(footerBox!.y).toBeGreaterThanOrEqual(0)
    expect(footerBox!.y + footerBox!.height).toBeGreaterThanOrEqual((viewport?.height ?? 0) - 1)
    expect(footerBox!.y + footerBox!.height).toBeLessThanOrEqual((viewport?.height ?? 0) + 1)
    expect(placement.top).toBeGreaterThanOrEqual((main?.y ?? 0) + (main?.height ?? 0) - 1)
    expect(footerBox!.y).toBeGreaterThanOrEqual((main?.y ?? 0) + (main?.height ?? 0) - 1)
    const pageScroll = await page.evaluate(() => window.scrollY)
    expect(pageScroll).toBe(0)
    const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight)
    expect(documentHeight).toBeLessThanOrEqual((viewport?.height ?? 0) + 1)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }

  async function expectLastContentReachable(last: Locator) {
    const main = page.locator("main")
    await main.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await expect(last).toBeVisible()
    const lastBox = await last.boundingBox()
    const footerBox = await page.locator("footer").boundingBox()
    expect(lastBox).not.toBeNull()
    expect(footerBox).not.toBeNull()
    expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual((footerBox?.y ?? 0) + 1)
    await expectPinnedFooter()
  }

  await page.goto("/products/hv-c30-089")
  await expect(page.getByRole("heading", { level: 1, name: "Nordic C30/37" })).toBeVisible()
  await expectPinnedFooter()
  const credit = page.getByRole("link", { name: "Built by Denys Sergushkin" })
  await credit.hover()
  await expect(credit).toHaveCSS("text-decoration-line", "underline")
  await credit.focus()
  const ring = await credit.evaluate((el) => getComputedStyle(el).boxShadow)
  expect(ring).not.toBe("none")
  await expectLastContentReachable(
    page.getByText("Shares of this indicator only. They are part of the fictional declaration, and they will not match the shape of a different indicator."),
  )

  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  await expect(page.getByRole("heading", { level: 1, name: "Comparison" })).toBeVisible()
  await expectPinnedFooter()
  await expectLastContentReachable(page.locator("section[aria-labelledby='gap-heading']").locator("[data-slot=card]").last())

  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto("/products/hv-c30-089")
  await expect(page.getByRole("heading", { level: 1, name: "Nordic C30/37" })).toBeVisible()
  await expectPinnedFooter()
  await expectLastContentReachable(
    page.getByText("Shares of this indicator only. They are part of the fictional declaration, and they will not match the shape of a different indicator."),
  )

  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  await expect(page.getByRole("heading", { level: 1, name: "Comparison" })).toBeVisible()
  await expectPinnedFooter()

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/products/does-not-exist")
  await expect(page.getByRole("heading", { name: "That product is not in the library" })).toBeVisible()
  await expectPinnedFooter()
})

test("copy comparison link confirms, stays put, and recovers", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  const button = page.getByRole("button", { name: "Copy comparison link" })
  const status = page.getByRole("status")
  await expect(button).toBeVisible()
  await expect(button).toHaveAttribute("data-status", "idle")
  await button.focus()
  await expect(button).toBeFocused()

  const before = await button.boundingBox()
  expect(before).not.toBeNull()
  const heading = await page.getByRole("heading", { level: 1, name: "Comparison" }).boundingBox()

  await page.keyboard.press("Enter")
  await expect(button).toHaveAttribute("data-status", "copied")
  await expect(button.getByText("Link copied")).toBeVisible()
  await expect(status).toHaveText("Link copied")
  await expect(button).toHaveAttribute("aria-label", "Copy comparison link")

  const copied = await button.boundingBox()
  expect(copied?.width).toBe(before?.width)
  expect(copied?.x).toBe(before?.x)
  const headingAfter = await page.getByRole("heading", { level: 1, name: "Comparison" }).boundingBox()
  expect(headingAfter?.x).toBe(heading?.x)

  const check = button.locator("svg").nth(1).locator("path")
  await expect.poll(async () => check.evaluate((path) => getComputedStyle(path).strokeDashoffset)).toBe("0px")
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url())

  await expect(button).toHaveAttribute("data-status", "idle", { timeout: 4000 })
  await expect(button.getByText("Copy comparison link")).toBeVisible()
  await expect(status).toHaveText("")
  const back = await button.boundingBox()
  expect(back?.width).toBe(before?.width)
  expect(await status.evaluate((el) => el.parentElement?.getAttribute("data-slot"))).not.toBe("button")

  await page.setViewportSize({ width: 320, height: 700 })
  const narrow = await button.boundingBox()
  expect(narrow).not.toBeNull()
  expect(narrow!.x).toBeGreaterThanOrEqual(-1)
  expect(narrow!.x + narrow!.width).toBeLessThanOrEqual(321)
})

test("copy comparison link snaps when motion is reduced", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  const button = page.getByRole("button", { name: "Copy comparison link" })
  const check = button.locator("svg").nth(1).locator("path")
  await button.click()
  await expect(button).toHaveAttribute("data-status", "copied")
  await expect(button).toHaveAttribute("data-motion", "instant")
  await expect.poll(async () => check.evaluate((path) => getComputedStyle(path).strokeDashoffset)).toBe("0px")
})

test("copy comparison link reports a clipboard failure", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  await page.evaluate(() => {
    const deny = () => Promise.reject(new Error("denied"))
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: deny },
    })
    document.execCommand = () => false
  })

  const button = page.getByRole("button", { name: "Copy comparison link" })
  const before = await button.boundingBox()
  await button.click()
  await expect(button).toHaveAttribute("data-status", "error")
  await expect(button.getByText("Couldn't copy")).toBeVisible()
  await expect(page.getByRole("status")).toHaveText("Couldn't copy")
  const after = await button.boundingBox()
  expect(after?.width).toBe(before?.width)
  await expect(button).toHaveAttribute("data-status", "idle", { timeout: 4000 })
})

test("difference bars name the winner and grow again when the products change", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  const difference = page.getByRole("region", { name: "Difference", exact: true })
  await expect(difference).toBeVisible()
  await expect(difference).toHaveAttribute("data-fair", "true")

  const warming = difference.locator("[data-indicator=gwp]")
  const water = difference.locator("[data-indicator=wdp]")
  await expect(warming).toContainText("11% less CO₂ with Nordic")
  await expect(water).toContainText("10% less water with Meridian")

  const warmingBar = warming.locator(".difference-bar")
  const waterBar = water.locator(".difference-bar")
  await expect(warmingBar).toHaveAttribute("data-side", "left")
  await expect(waterBar).toHaveAttribute("data-side", "right")
  await expect(warmingBar).toHaveCSS("animation-name", "difference-grow")

  const started = await warmingBar.evaluate((element) => element.getAnimations()[0]?.startTime ?? null)
  expect(started).not.toBeNull()

  await page.getByRole("button", { name: "Ozone depletion" }).click()
  await expect(difference.locator("[data-indicator=odp]")).toHaveCount(0)
  await expect(warming).toContainText("11% less CO₂ with Nordic")
  const startedAfter = await warmingBar.evaluate((element) => element.getAnimations()[0]?.startTime ?? null)
  expect(startedAfter).toBe(started)

  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("tab", { name: /Public database/ }).click()
  await dialog.getByRole("checkbox", { name: /Meridian C30\/37/ }).uncheck()
  await dialog.getByRole("tab", { name: /Own library/ }).click()
  await dialog.getByRole("checkbox", { name: /Harbour C25\/30/ }).check()
  await dialog.getByRole("button", { name: "Compare 2 products" }).click()

  await expect(page).toHaveURL(/\/products\/hv-c30-089\?with=hv-c25-110&show=gwp,ap,ep,pocp,adpe,adpf,wdp$/)
  const nextWarming = page.locator("[data-indicator=gwp]")
  await expect(nextWarming).toContainText("20% less CO₂ with Harbour")
  const nextBar = nextWarming.locator(".difference-bar")
  await expect(nextBar).toHaveAttribute("data-side", "right")
  await expect.poll(async () =>
    nextBar.evaluate((element) => {
      const animation = element.getAnimations()[0]
      const started = Number(animation?.startTime)
      if (!Number.isFinite(started)) return Number.POSITIVE_INFINITY
      return performance.now() - started
    }),
  ).toBeLessThan(1500)

  const grownRight = await nextBar.evaluate((element) => {
    const bar = element.getBoundingClientRect()
    const track = element.parentElement?.parentElement?.getBoundingClientRect()
    if (!track) return false
    const centre = track.left + track.width / 2
    return bar.left >= centre - 1 && bar.right > centre + 4
  })
  expect(grownRight).toBe(true)
})

test("difference bars are fully drawn when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  const bar = page.locator("[data-indicator=gwp] .difference-bar")
  await expect(bar).toBeVisible()
  const motion = await bar.evaluate((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return {
      name: style.animationName,
      width: box.width,
    }
  })
  expect(motion.name).toBe("none")
  expect(motion.width).toBeGreaterThan(8)

  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("tab", { name: /Public database/ }).click()
  await dialog.getByRole("checkbox", { name: /Meridian C30\/37/ }).uncheck()
  await dialog.getByRole("tab", { name: /Own library/ }).click()
  await dialog.getByRole("checkbox", { name: /Harbour C25\/30/ }).check()
  await dialog.getByRole("button", { name: "Compare 2 products" }).click()

  const next = page.locator("[data-indicator=gwp] .difference-bar")
  await expect(page.locator("[data-indicator=gwp]")).toContainText("20% less CO₂ with Harbour")
  await expect.poll(async () =>
    next.evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none")
  const width = await next.evaluate((element) => element.getBoundingClientRect().width)
  expect(width).toBeGreaterThan(8)
})

test("an unfair comparison does not colour the difference as a win", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-slab-200")
  const difference = page.getByRole("region", { name: "Difference", exact: true })
  await expect(difference).toHaveAttribute("data-fair", "false")
  const warming = difference.locator("[data-indicator=gwp]")
  await expect(warming).toContainText("77% less CO₂ with Meridian · not the same basis")
  const bar = warming.locator(".difference-bar")
  await expect(bar).toHaveAttribute("data-side", "right")
  await expect(bar).toHaveAttribute("data-fair", "false")
  await expect(warming.locator("p").last()).toHaveClass(/text-worse/)
})

test("set as baseline swaps the comparison URL and the percentages", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  await expect(page.getByText("Percentages are against Nordic C30/37")).toBeVisible()
  await expect(page.getByText("higher than Nordic C30/37").first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Set as baseline for Nordic C30/37" })).toHaveCount(0)

  await page.getByRole("button", { name: "Set as baseline for Meridian C30/37" }).click()

  await expect(page).toHaveURL(/\/products\/mx-c30-441\?with=hv-c30-089$/)
  await expect(page.getByText("Percentages are against Meridian C30/37")).toBeVisible()
  await expect(page.getByText("lower than Meridian C30/37").first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "Against Meridian C30/37" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Set as baseline for Nordic C30/37" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Set as baseline for Meridian C30/37" })).toHaveCount(0)

  const cards = page.locator("ul.grid").first().locator("li")
  await expect(cards.nth(0)).toContainText("Meridian C30/37")
  await expect(cards.nth(0)).toContainText("Base")
  await expect(cards.nth(1)).toContainText("Nordic C30/37")

  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByText("Search matches name, manufacturer, category and product ID")).toBeVisible()
  await dialog.getByRole("button", { name: "Cancel" }).click()

  await page.goBack()
  await expect(page).toHaveURL(/\/products\/hv-c30-089\?with=mx-c30-441$/)
  await expect(page.getByText("Percentages are against Nordic C30/37")).toBeVisible()
})

test("profile, compare, two products, shareable comparison", async ({ page }) => {
  await page.goto("/products/hv-c30-089")

  await expect(page.getByRole("heading", { level: 1, name: "Nordic C30/37" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Copy comparison link" })).toHaveCount(0)
  await expect(page.getByText("kg CO2e").first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "Eight indicators" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Lifecycle stages A1–A3" })).toBeVisible()

  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Select products to compare" })).toBeVisible()

  await dialog.getByRole("tab", { name: /Public database/ }).click()
  await dialog.getByLabel("Search by name, manufacturer, category, or product ID").fill("Meridian C30/37")
  const row = dialog.getByRole("checkbox", { name: /Meridian C30\/37/ })
  await row.focus()
  await expect(dialog.getByRole("complementary", { name: "Product preview" })).toContainText("Meridian C30/37")
  await row.check()
  await dialog.getByRole("button", { name: "Compare 2 products" }).click()

  await expect(page).toHaveURL(/\/products\/hv-c30-089\?with=mx-c30-441$/)
  await expect(page.getByRole("heading", { level: 1, name: "Comparison" })).toBeVisible()
  await expect(page.getByText("higher than Nordic C30/37").first()).toBeVisible()
  await expect(page.getByText("declared unit and method match")).toBeVisible()

  await page.getByRole("button", { name: "Ozone depletion" }).click()
  await expect(page.getByRole("button", { name: "Ozone depletion" })).toHaveAttribute("aria-pressed", "false")

  await page.reload()
  await expect(page.getByRole("heading", { level: 1, name: "Comparison" })).toBeVisible()
  await expect(page.getByText("Meridian C30/37").first()).toBeVisible()

  await page.getByRole("link", { name: "Profile" }).click()
  await expect(page).toHaveURL(/\/products\/hv-c30-089$/)
  await expect(page.getByRole("heading", { level: 1, name: "Nordic C30/37" })).toBeVisible()
})

test("compare search with no matches shows an empty state and can clear", async ({ page }) => {
  await page.goto("/products/hv-c30-089")
  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("tab", { name: /Public database/ }).click()
  await dialog.getByLabel("Search by name, manufacturer, category, or product ID").fill("no-such-mix")

  const empty = dialog.getByRole("status")
  await expect(empty).toContainText("No products match “no-such-mix”")
  await expect(empty).toContainText("Nothing in Public database matches")
  await expect(dialog.getByRole("complementary", { name: "Product preview" })).toContainText("Nordic C30/37")
  await expect(dialog.getByRole("checkbox", { name: /Meridian C30\/37/ })).toHaveCount(0)

  await dialog.getByRole("button", { name: "Clear search" }).click()
  await expect(dialog.getByLabel("Search by name, manufacturer, category, or product ID")).toHaveValue("")
  await expect(dialog.getByRole("checkbox", { name: /Meridian C30\/37/ })).toBeVisible()
  await expect(empty).toHaveCount(0)
})

test("empty search state skips the fade when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/products/hv-c30-089")
  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Search by name, manufacturer, category, or product ID").fill("no-such-mix")
  const empty = dialog.getByRole("status")
  await expect(empty).toBeVisible()
  const animation = await empty.evaluate((element) => getComputedStyle(element).animationName)
  expect(animation).toBe("none")
})

test("comparison and the compare dialog stay usable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  await expect(page.getByRole("heading", { level: 1, name: "Comparison" })).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
  await expect(page.getByRole("button", { name: "Compare", exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  const confirm = dialog.getByRole("button", { name: "Compare 2 products" })
  await expect(confirm).toBeVisible()
  const box = await confirm.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(801)
  await confirm.click()
  await expect(page.getByRole("heading", { level: 1, name: "Comparison" })).toBeVisible()
})

test("copy comparison link sits beside the heading", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  const heading = page.getByRole("heading", { level: 1, name: "Comparison" })
  const button = page.getByRole("button", { name: "Copy comparison link" })
  const headingBox = await heading.boundingBox()
  const buttonBox = await button.boundingBox()
  expect(headingBox).not.toBeNull()
  expect(buttonBox).not.toBeNull()
  expect(buttonBox!.x).toBeGreaterThan(headingBox!.x + headingBox!.width - 1)
  expect(buttonBox!.x).toBeLessThan(headingBox!.x + headingBox!.width + 48)
  expect(Math.abs(buttonBox!.y - headingBox!.y)).toBeLessThan(16)
})

test("the flow chart draws stage bands into each product", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  const flow = page.locator("[data-sankey=gwp].sankey-flow")
  await expect(flow).toBeVisible()
  await expect(page.getByRole("heading", { name: "Where the difference comes from" })).toBeVisible()
  await expect(flow.locator(".sankey-link")).toHaveCount(6)
  await expect(page.getByRole("img", { name: /Nordic C30\/37/ })).toBeVisible()
  await expect(page.getByRole("img", { name: /Meridian C30\/37/ })).toBeVisible()

  const nordicA1 = await flow
    .locator('.sankey-link[data-product="hv-c30-089"][data-stage="A1"]')
    .evaluate((path) => path.getBoundingClientRect().height)
  const meridianA1 = await flow
    .locator('.sankey-link[data-product="mx-c30-441"][data-stage="A1"]')
    .evaluate((path) => path.getBoundingClientRect().height)
  expect(meridianA1).toBeGreaterThan(nordicA1)

  await page.getByRole("button", { name: "Flow WDP" }).click()
  await expect(page.locator("[data-sankey=wdp].sankey-flow")).toBeVisible()
  await expect(page.locator("[data-sankey=gwp].sankey-flow")).toHaveCount(0)
})

test("the flow chart leaves a negative timber stage off the bands", async ({ page }) => {
  await page.goto("/products/hv-clt-140?with=bg-glulam")
  const flow = page.locator("[data-sankey=gwp].sankey-flow")
  await expect(flow).toBeVisible()
  await expect(flow.locator(".sankey-link")).toHaveCount(4)
  await expect(page.getByText("A band cannot be negative")).toBeVisible()
  await expect(page.getByRole("img", { name: /Crosslam 140/ })).toBeVisible()
})

test("the flow chart is fully drawn when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  const flow = page.locator("[data-sankey=gwp].sankey-flow")
  await expect(flow).toBeVisible()
  await expect(flow).toHaveAttribute("data-motion", "instant")
  const motion = await flow.evaluate((element) => getComputedStyle(element).animationName)
  expect(motion).toBe("none")
  await expect(flow.locator(".sankey-link")).toHaveCount(6)
})

test("the chosen indicators stay in the link", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")
  const ozone = page.getByRole("button", { name: "Ozone depletion" })
  const warming = page.getByRole("button", { name: "Global warming" })
  await ozone.click()
  await expect(page).toHaveURL(/\?with=mx-c30-441&show=gwp,ap,ep,pocp,adpe,adpf,wdp$/)

  await page.reload()
  await expect(ozone).toHaveAttribute("aria-pressed", "false")
  await expect(warming).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("[data-indicator=odp]")).toHaveCount(0)

  await page.getByRole("button", { name: /Set as baseline/ }).click()
  await expect(page).toHaveURL(/\/products\/mx-c30-441\?with=hv-c30-089&show=gwp,ap,/)
  await expect(ozone).toHaveAttribute("aria-pressed", "false")

  await ozone.click()
  await expect(page).toHaveURL(/\/products\/mx-c30-441\?with=hv-c30-089$/)
})
