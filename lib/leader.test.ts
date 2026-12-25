import { describe, expect, it } from "vitest"

import { INDICATOR_KEYS } from "@/data/types"
import { getProduct } from "@/data/seed"
import { leaderChips, leaderSummary } from "@/lib/leader"

describe("leaderSummary", () => {
  const nordic = getProduct("hv-c30-089")!
  const meridian = getProduct("mx-c30-441")!
  const pier = getProduct("hv-c45-204")!
  const slab = getProduct("mx-slab-200")!

  it("names Nordic on the fair pair, with the real minerals gap", () => {
    const summary = leaderSummary([nordic, meridian], INDICATOR_KEYS)
    expect(summary.fair).toBe(true)
    expect(summary.leaderIds).toEqual([nordic.id])
    expect(summary.wins).toBe(7)
    expect(summary.activeCount).toBe(8)
    expect(summary.biggestKey).toBe("adpe")
    expect(summary.sentence).toBe(
      "Nordic is lower on 7 of 8 indicators, the biggest gap is 22% less minerals.",
    )
  })

  it("recounts when an indicator is turned off", () => {
    const keys = INDICATOR_KEYS.filter((key) => key !== "wdp")
    const summary = leaderSummary([nordic, meridian], keys)
    expect(summary.wins).toBe(7)
    expect(summary.activeCount).toBe(7)
    expect(summary.sentence).toBe(
      "Nordic is lower on 7 of 7 indicators, the biggest gap is 22% less minerals.",
    )
  })

  it("follows a single remaining indicator", () => {
    const summary = leaderSummary([nordic, meridian], ["gwp"])
    expect(summary.sentence).toBe(
      "Nordic is lower on 1 of 1 indicator, the biggest gap is 11% less CO₂.",
    )
  })

  it("does not style an unfair basis as a ranking", () => {
    const summary = leaderSummary([nordic, slab], INDICATOR_KEYS)
    expect(summary.fair).toBe(false)
    expect(summary.sentence).toMatch(/not the same basis$/)
    expect(summary.sentence).toMatch(/biggest gap/)
  })

  it("names a three-product leader from the same figures", () => {
    const summary = leaderSummary([nordic, meridian, pier], INDICATOR_KEYS)
    expect(summary.leaderIds).toEqual([nordic.id])
    expect(summary.sentence).toMatch(/^Nordic is lower on /)
    expect(summary.sentence).toMatch(/of 8 indicators/)
  })
})

describe("leaderChips", () => {
  it("marks Nordic on global warming and Meridian on water", () => {
    const nordic = getProduct("hv-c30-089")!
    const meridian = getProduct("mx-c30-441")!
    const chips = leaderChips([nordic, meridian], INDICATOR_KEYS)
    expect(chips.find((chip) => chip.key === "gwp")?.winnerName).toBe("Nordic")
    expect(chips.find((chip) => chip.key === "wdp")?.winnerName).toBe("Meridian")
    expect(chips.find((chip) => chip.key === "adpe")?.winnerId).toBe(nordic.id)
  })
})
