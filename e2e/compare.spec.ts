import { expect, test } from "@playwright/test"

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
    /^https:\/\/impact-compare\.vercel\.app\/opengraph-image/,
  )
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image")
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title)
  await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", description)
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact-compare\.vercel\.app\/opengraph-image/,
  )

  const image = await page.request.get("/opengraph-image")
  expect(image.status()).toBe(200)
  expect(image.headers()["content-type"]).toContain("image/png")
  const body = await image.body()
  expect(body.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
  expect(body.byteLength).toBeGreaterThan(8_000)
})

test("a comparison link unfurls as that pair", async ({ page }) => {
  await page.goto("/products/hv-c30-089?with=mx-c30-441")

  const imageUrl =
    /^https:\/\/impact-compare\.vercel\.app\/products\/hv-c30-089\/with\/mx-c30-441\/opengraph-image/
  const title = "Relative — Nordic C30/37 against Meridian C30/37"

  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", imageUrl)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title)
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    /fictional/i,
  )
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", imageUrl)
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
    /^https:\/\/impact-compare\.vercel\.app\/opengraph-image/,
  )

  await page.goto("/products/hv-c30-089?with=mx-c30-441,hv-c45-204")
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/impact-compare\.vercel\.app\/opengraph-image/,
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

  async function expectLinks() {
    await expect(page.getByText(disclaimer)).toBeVisible()
    const nav = page.getByRole("navigation", { name: "About this project" })
    const github = nav.getByRole("link", { name: "GitHub" })
    const readme = nav.getByRole("link", { name: "README" })
    const credit = nav.getByRole("link", { name: "Built by Denys Sergushkin" })
    await expect(github).toHaveAttribute("href", "https://github.com/sergushkincom/impact-compare")
    await expect(readme).toHaveAttribute("href", "https://github.com/sergushkincom/impact-compare#readme")
    await expect(credit).toHaveAttribute("href", "https://sergushkin.com")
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
    const main = await page.locator("main").boundingBox()
    expect(main).not.toBeNull()
    expect(placement.top).toBeGreaterThanOrEqual((main?.y ?? 0) + (main?.height ?? 0) - 1)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }

  await page.goto("/products/hv-c30-089")
  await expectLinks()
  const credit = page.getByRole("link", { name: "Built by Denys Sergushkin" })
  await credit.hover()
  await expect(credit).toHaveCSS("text-decoration-line", "underline")
  await credit.focus()
  const ring = await credit.evaluate((el) => getComputedStyle(el).boxShadow)
  expect(ring).not.toBe("none")

  await page.setViewportSize({ width: 320, height: 700 })
  await expectLinks()

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/products/does-not-exist")
  await expect(page.getByRole("heading", { name: "That product is not in the library" })).toBeVisible()
  await expectLinks()
})

test("profile, compare, two products, shareable comparison", async ({ page }) => {
  await page.goto("/products/hv-c30-089")

  await expect(page.getByRole("heading", { level: 1, name: "Nordic C30/37" })).toBeVisible()
  await expect(page.getByText("kg CO2e").first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "Eight indicators" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Lifecycle stages A1–A3" })).toBeVisible()

  await page.getByRole("button", { name: "Compare", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Select products to compare" })).toBeVisible()

  await dialog.getByRole("tab", { name: /Public database/ }).click()
  await dialog.getByLabel("Search by name, category, or product ID").fill("Meridian C30/37")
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
