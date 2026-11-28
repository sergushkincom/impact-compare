import { describe, expect, it } from "vitest"

import { getProduct } from "@/data/seed"
import { axisScore, percentDelta } from "@/lib/compare"
import { deltaWord, formatNumber } from "@/lib/format"
import {
  pairAlt,
  pairDescription,
  pairImagePath,
  pairTitle,
  SHARE_DESCRIPTION,
  SHARE_TITLE,
  shareCard,
} from "@/lib/share"

describe("share card", () => {
  const card = shareCard()

  it("is the fair Nordic against Meridian comparison", () => {
    expect(card.baseName).toBe("Nordic C30/37")
    expect(card.otherName).toBe("Meridian C30/37")
    expect(card.baseId).toBe("hv-c30-089")
    expect(card.otherId).toBe("mx-c30-441")
    expect(card.declaredUnit).toBe("1 m³")
    expect(card.method).toBe("EN 15804+A2")
    expect(card.rows.map((row) => row.key)).toEqual(["gwp", "adpf", "wdp"])
  })

  it("shows global warming higher and water lower", () => {
    const gwp = card.rows.find((row) => row.key === "gwp")
    const water = card.rows.find((row) => row.key === "wdp")
    const energy = card.rows.find((row) => row.key === "adpf")
    expect(gwp).toMatchObject({ baseText: "268", otherText: "297", percent: "+11%", word: "higher" })
    expect(energy).toMatchObject({ baseText: "1,540", otherText: "1,709", percent: "+11%", word: "higher" })
    expect(water).toMatchObject({ baseText: "6.8", otherText: "6.12", percent: "−10%", word: "lower" })
    expect(gwp!.otherBar).toBeGreaterThan(gwp!.baseBar)
    expect(water!.otherBar).toBeLessThan(water!.baseBar)
  })

  it("says the figures are fictional in the text that accompanies the image", () => {
    expect(SHARE_TITLE).toContain("Relative")
    expect(SHARE_DESCRIPTION.toLowerCase()).toContain("fictional")
    expect(SHARE_DESCRIPTION).toContain("water is lower")
  })

  it("reads another pair from the catalogue", () => {
    const base = getProduct("hv-clt-140")
    const other = getProduct("bg-glulam")
    const timber = shareCard("hv-clt-140", "bg-glulam")
    expect(base).toBeDefined()
    expect(other).toBeDefined()
    expect(timber).not.toBeNull()
    if (!timber || !base || !other) return
    expect(timber.baseName).toBe("Crosslam 140")
    expect(timber.otherName).toBe("Birch & Grain glulam")
    expect(timber.sameBasis).toBe(true)
    expect(timber.axes).toHaveLength(8)
    const gwp = timber.rows.find((row) => row.key === "gwp")
    expect(gwp?.baseText).toBe(formatNumber(base.totals.gwp))
    expect(gwp?.otherText).toBe(formatNumber(other.totals.gwp))
    expect(gwp?.word).toBe(deltaWord(percentDelta(base.totals.gwp, other.totals.gwp)))
    for (const axis of timber.axes) {
      const values = [base.totals[axis.key], other.totals[axis.key]]
      expect(axis.base).toBe(axisScore(values[0], values))
      expect(axis.other).toBe(axisScore(values[1], values))
    }
    expect(pairTitle(timber)).toBe("Relative — Crosslam 140 against Birch & Grain glulam")
    expect(pairDescription(timber).toLowerCase()).toContain("fictional")
    expect(pairImagePath(timber.baseId, timber.otherId)).toBe(
      "/products/hv-clt-140/with/bg-glulam/opengraph-image",
    )
  })

  it("does not call a mismatched pair a ranking", () => {
    const wool = shareCard("hv-wool-100", "lw-batt-100")
    expect(wool?.sameBasis).toBe(false)
    expect(wool?.rows.find((row) => row.key === "wdp")).toMatchObject({
      baseUnit: "m³ world eq",
      otherUnit: "m³",
    })
    expect(pairDescription(wool!)).toBe("Not the same basis. Every figure is fictional.")
    expect(pairAlt(wool!)).toContain("Not the same basis")
  })

  it("returns null when the pair is not in the catalogue", () => {
    expect(shareCard("hv-c30-089", "missing")).toBeNull()
    expect(shareCard("hv-c30-089", "hv-c30-089")).toBeNull()
  })
})
