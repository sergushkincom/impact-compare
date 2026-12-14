import type { BetterWhen, IndicatorKey, Product } from "@/data/types"
import { indicatorMeta } from "@/data/types"
import { comparabilityIssues, percentDelta } from "@/lib/compare"
import { formatPercentMagnitude } from "@/lib/format"

/** Gaps smaller than this read as "About the same". One percent point. */
export const DIFFERENCE_TINY_PERCENT = 1

export type DifferenceSide = "left" | "right" | "center"

export type DifferenceReading = {
  id: string
  name: string
  value: number
}

export type DifferenceRow = {
  key: IndicatorKey
  side: DifferenceSide
  /** Absolute percent quoted in the label. Null when the row has no percentage. */
  magnitude: number | null
  label: string
  winnerId: string | null
  fair: boolean
}

/** Shortest leading words that still name one product in this comparison. */
export function spokenName(id: string, readings: readonly DifferenceReading[]): string {
  const product = readings.find((item) => item.id === id)
  if (!product) return id
  const words = product.name.split(/\s+/)
  for (let count = 1; count < words.length; count++) {
    const stem = words.slice(0, count).join(" ")
    const clash = readings.some((other) => {
      if (other.id === id) return false
      return other.name.split(/\s+/).slice(0, count).join(" ") === stem
    })
    if (!clash) return stem
  }
  return product.name
}

function prefers(value: number, other: number, better: BetterWhen): boolean {
  return better === "lower" ? value < other : value > other
}

function bestIndex(values: readonly number[], better: BetterWhen): number {
  let index = 0
  for (let cursor = 1; cursor < values.length; cursor++) {
    if (prefers(values[cursor], values[index], better)) index = cursor
  }
  return index
}

function withBasis(label: string, fair: boolean): string {
  return fair ? label : `${label} · not the same basis`
}

/**
 * One indicator, for the products on screen. The first reading is the base
 * and sits on the left of the centre line. The percent uses the same
 * base-relative change as the tiles.
 */
export function describeDifference(input: {
  readings: readonly DifferenceReading[]
  better: BetterWhen
  plain: string
  fair: boolean
}): Omit<DifferenceRow, "key"> {
  const { readings, better, plain, fair } = input
  const base = readings[0]
  const same = {
    side: "center" as const,
    magnitude: null,
    label: withBasis("About the same", fair),
    winnerId: null,
    fair,
  }
  if (!base || readings.length < 2) return same

  const values = readings.map((item) => item.value)
  if (values.every((value) => value === values[0])) return same

  const winnerAt = bestIndex(values, better)
  const winner = readings[winnerAt]
  const winnerName = spokenName(winner.id, readings)
  const word = better === "lower" ? "less" : "more"
  const side: DifferenceSide = winner.id === base.id ? "left" : "right"

  const directionOnly = (named: string) => ({
    side,
    magnitude: null,
    label: withBasis(`${word[0].toUpperCase()}${word.slice(1)} ${plain} with ${named}`, fair),
    winnerId: winner.id,
    fair,
  })

  if (!Number.isFinite(base.value) || base.value === 0) return directionOnly(winnerName)

  const gaps = readings.slice(1).map((item) => ({
    item,
    delta: percentDelta(base.value, item.value),
  }))
  const allTiny = gaps.every(
    (gap) => gap.delta !== null && Math.abs(gap.delta) < DIFFERENCE_TINY_PERCENT,
  )
  if (allTiny) return same

  let magnitude: number | null
  let than: string | undefined
  if (winner.id === base.id) {
    let widest = gaps[0]
    for (const gap of gaps) {
      if (gap.delta === null) continue
      if (widest?.delta === null || Math.abs(gap.delta) > Math.abs(widest.delta ?? 0)) widest = gap
    }
    magnitude = widest?.delta === null || widest?.delta === undefined ? null : Math.abs(widest.delta)
    if (readings.length > 2 && widest?.item) than = spokenName(widest.item.id, readings)
  } else {
    const delta = percentDelta(base.value, winner.value)
    magnitude = delta === null ? null : Math.abs(delta)
    if (readings.length > 2) than = spokenName(base.id, readings)
  }

  if (magnitude === null) return directionOnly(winnerName)

  const tail = than ? ` than ${than}` : ""
  const percent = formatPercentMagnitude(magnitude).replace(/\.0%$/, "%")
  return {
    side,
    magnitude,
    label: withBasis(`${percent} ${word} ${plain} with ${winnerName}${tail}`, fair),
    winnerId: winner.id,
    fair,
  }
}

export function differenceRows(products: readonly Product[], keys: readonly IndicatorKey[]): DifferenceRow[] {
  const fair = comparabilityIssues([...products]).length === 0
  return keys.map((key) => {
    const meta = indicatorMeta(key)
    const described = describeDifference({
      readings: products.map((product) => ({
        id: product.id,
        name: product.name,
        value: product.totals[key],
      })),
      better: meta.better,
      plain: meta.plain,
      fair,
    })
    return { key, ...described }
  })
}

/** 0–1 share of the longest gap in this set. Ties and missing percents stay at 0. */
export function differenceExtent(magnitude: number | null, max: number): number {
  if (magnitude === null || !Number.isFinite(magnitude) || magnitude <= 0 || max <= 0) return 0
  return Math.min(1, magnitude / max)
}
