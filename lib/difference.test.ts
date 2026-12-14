import { describe, expect, it } from "vitest"

import { getProduct } from "@/data/seed"
import { percentDelta } from "@/lib/compare"
import {
  DIFFERENCE_TINY_PERCENT,
  describeDifference,
  differenceExtent,
  differenceRows,
  spokenName,
  type DifferenceReading,
} from "@/lib/difference"
import { formatPercentMagnitude } from "@/lib/format"

function reading(id: string, name: string, value: number): DifferenceReading {
  return { id, name, value }
}

describe("spokenName", () => {
  it("keeps the first word when it belongs to one product", () => {
    const readings = [
      reading("hv-c30-089", "Nordic C30/37", 1),
      reading("mx-c30-441", "Meridian C30/37", 2),
    ]
    expect(spokenName("hv-c30-089", readings)).toBe("Nordic")
    expect(spokenName("mx-c30-441", readings)).toBe("Meridian")
  })

  it("keeps enough words to separate two products that start the same way", () => {
    const readings = [
      reading("a", "Nordic C30/37", 1),
      reading("b", "Nordic C30/37 recycled", 2),
    ]
    expect(spokenName("a", readings)).toBe("Nordic C30/37")
    expect(spokenName("b", readings)).toBe("Nordic C30/37 recycled")
  })
})

describe("describeDifference", () => {
  const nordic = getProduct("hv-c30-089")!
  const meridian = getProduct("mx-c30-441")!
  const pier = getProduct("hv-c45-204")!
  const crosslam = getProduct("hv-clt-140")!
  const glulam = getProduct("bg-glulam")!

  it("names the lower-impact product on a fair pair, matching the tile percent", () => {
    const gwp = describeDifference({
      readings: [
        reading(nordic.id, nordic.name, nordic.totals.gwp),
        reading(meridian.id, meridian.name, meridian.totals.gwp),
      ],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(gwp.side).toBe("left")
    expect(gwp.winnerId).toBe(nordic.id)
    expect(gwp.magnitude).toBeCloseTo(11)
    expect(gwp.label).toBe("11% less CO₂ with Nordic")

    const water = describeDifference({
      readings: [
        reading(nordic.id, nordic.name, nordic.totals.wdp),
        reading(meridian.id, meridian.name, meridian.totals.wdp),
      ],
      better: "lower",
      plain: "water",
      fair: true,
    })
    expect(water.side).toBe("right")
    expect(water.winnerId).toBe(meridian.id)
    expect(water.magnitude).toBeCloseTo(10)
    expect(water.label).toBe("10% less water with Meridian")
  })

  it("says about the same when the gap is under one percent", () => {
    const row = describeDifference({
      readings: [reading("a", "Nordic C30/37", 100), reading("b", "Meridian C30/37", 100.4)],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(Math.abs(percentDelta(100, 100.4)!)).toBeLessThan(DIFFERENCE_TINY_PERCENT)
    expect(row.side).toBe("center")
    expect(row.magnitude).toBeNull()
    expect(row.label).toBe("About the same")
  })

  it("keeps a gap of one percent", () => {
    const row = describeDifference({
      readings: [reading("a", "Nordic C30/37", 100), reading("b", "Meridian C30/37", 101)],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(row.label).toBe("1% less CO₂ with Nordic")
    expect(row.side).toBe("left")
  })

  it("follows a higher-is-better indicator instead of assuming lower", () => {
    const otherWins = describeDifference({
      readings: [reading("a", "Nordic C30/37", 10), reading("b", "Meridian C30/37", 15)],
      better: "higher",
      plain: "yield",
      fair: true,
    })
    expect(otherWins.side).toBe("right")
    expect(otherWins.label).toBe("50% more yield with Meridian")

    const baseWins = describeDifference({
      readings: [reading("a", "Nordic C30/37", 20), reading("b", "Meridian C30/37", 10)],
      better: "higher",
      plain: "yield",
      fair: true,
    })
    expect(baseWins.side).toBe("left")
    expect(baseWins.label).toBe("50% more yield with Nordic")
  })

  it("keeps the sign when global warming is negative", () => {
    const row = describeDifference({
      readings: [
        reading(crosslam.id, crosslam.name, crosslam.totals.gwp),
        reading(glulam.id, glulam.name, glulam.totals.gwp),
      ],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(crosslam.totals.gwp).toBeLessThan(0)
    expect(crosslam.totals.gwp).toBeLessThan(glulam.totals.gwp)
    expect(row.side).toBe("left")
    expect(row.winnerId).toBe(crosslam.id)
    expect(row.label).toBe("38% less CO₂ with Crosslam")
    expect(row.magnitude).toBeCloseTo(
      Math.abs(percentDelta(crosslam.totals.gwp, glulam.totals.gwp)!),
    )
  })

  it("names a winner without a percent when the base is zero", () => {
    const row = describeDifference({
      readings: [reading("a", "Nordic C30/37", 0), reading("b", "Meridian C30/37", 4)],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(row.magnitude).toBeNull()
    expect(row.side).toBe("left")
    expect(row.label).toBe("Less CO₂ with Nordic")
  })

  it("treats equal figures as about the same, including a zero base", () => {
    const row = describeDifference({
      readings: [reading("a", "Nordic C30/37", 0), reading("b", "Meridian C30/37", 0)],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(row.label).toBe("About the same")
    expect(row.side).toBe("center")
  })

  it("does not style an unfair basis as a win", () => {
    const row = describeDifference({
      readings: [
        reading(nordic.id, nordic.name, nordic.totals.gwp),
        reading(meridian.id, meridian.name, meridian.totals.gwp),
      ],
      better: "lower",
      plain: "CO₂",
      fair: false,
    })
    expect(row.fair).toBe(false)
    expect(row.label).toBe("11% less CO₂ with Nordic · not the same basis")
  })

  it("names the other product when three are on screen", () => {
    const row = describeDifference({
      readings: [
        reading(nordic.id, nordic.name, nordic.totals.gwp),
        reading(meridian.id, meridian.name, meridian.totals.gwp),
        reading(pier.id, pier.name, pier.totals.gwp),
      ],
      better: "lower",
      plain: "CO₂",
      fair: true,
    })
    expect(row.side).toBe("left")
    expect(row.label).toBe("27% less CO₂ with Nordic than Pier")
    expect(formatPercentMagnitude(row.magnitude!)).toBe("27%")
  })

  it("points at the challenger who beats the base", () => {
    const row = describeDifference({
      readings: [
        reading(nordic.id, nordic.name, nordic.totals.wdp),
        reading(meridian.id, meridian.name, meridian.totals.wdp),
        reading(pier.id, pier.name, pier.totals.wdp),
      ],
      better: "lower",
      plain: "water",
      fair: true,
    })
    expect(row.side).toBe("right")
    expect(row.winnerId).toBe(meridian.id)
    expect(row.label).toBe("10% less water with Meridian than Nordic")
  })
})

describe("differenceRows", () => {
  it("uses each indicator's own direction and skips inactive keys", () => {
    const nordic = getProduct("hv-c30-089")!
    const meridian = getProduct("mx-c30-441")!
    const rows = differenceRows([nordic, meridian], ["gwp", "wdp"])
    expect(rows.map((row) => row.key)).toEqual(["gwp", "wdp"])
    expect(rows.every((row) => row.fair)).toBe(true)
    expect(rows[0].label).toMatch(/less CO₂ with Nordic/)
    expect(rows[1].label).toMatch(/less water with Meridian/)
  })

  it("marks a unit mismatch as not a ranking", () => {
    const nordic = getProduct("hv-c30-089")!
    const slab = getProduct("mx-slab-200")!
    const [gwp] = differenceRows([nordic, slab], ["gwp"])
    expect(gwp.fair).toBe(false)
    expect(gwp.label).toMatch(/not the same basis/)
    expect(gwp.side).toBe("right")
  })
})

describe("differenceExtent", () => {
  it("scales each gap to the longest one", () => {
    expect(differenceExtent(10, 40)).toBeCloseTo(0.25)
    expect(differenceExtent(40, 40)).toBe(1)
    expect(differenceExtent(null, 40)).toBe(0)
    expect(differenceExtent(10, 0)).toBe(0)
  })
})
