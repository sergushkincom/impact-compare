import type { IndicatorKey, Product } from "@/data/types"
import { indicatorMeta } from "@/data/types"
import { comparabilityIssues } from "@/lib/compare"
import { differenceRows, spokenName, type DifferenceRow } from "@/lib/difference"
import { formatPercentMagnitude } from "@/lib/format"

export type LeaderChip = {
  key: IndicatorKey
  winnerId: string | null
  winnerName: string | null
  fair: boolean
}

export type LeaderSummary = {
  fair: boolean
  activeCount: number
  /** Products tied for the most wins. Empty when nobody leads. */
  leaderIds: string[]
  wins: number
  biggestKey: IndicatorKey | null
  sentence: string
  chips: LeaderChip[]
}

function readingsOf(products: readonly Product[]) {
  return products.map((product) => ({ id: product.id, name: product.name, value: 0 }))
}

function joinNames(names: readonly string[]): string {
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

function indicatorWord(count: number): string {
  return count === 1 ? "indicator" : "indicators"
}

function gapClause(row: DifferenceRow | null, products: readonly Product[]): string | null {
  if (!row || !row.winnerId) return null
  const meta = indicatorMeta(row.key)
  const winner = spokenName(row.winnerId, readingsOf(products))
  if (row.magnitude === null) return `the biggest gap is less ${meta.plain} with ${winner}`
  const percent = formatPercentMagnitude(row.magnitude).replace(/\.0%$/, "%")
  return `the biggest gap is ${percent} less ${meta.plain}`
}

function biggestGap(rows: readonly DifferenceRow[]): DifferenceRow | null {
  let best: DifferenceRow | null = null
  for (const row of rows) {
    if (!row.winnerId) continue
    if (!best) {
      best = row
      continue
    }
    const next = row.magnitude ?? -1
    const current = best.magnitude ?? -1
    if (next > current) best = row
  }
  return best
}

function withBasis(sentence: string, fair: boolean): string {
  return fair ? sentence : `${sentence} · not the same basis`
}

/**
 * Who leads on the indicators currently shown. A win is the same reading as
 * the Difference block: lower impact, and a gap of at least one percent.
 */
export function leaderSummary(
  products: readonly Product[],
  keys: readonly IndicatorKey[],
): LeaderSummary {
  const fair = comparabilityIssues([...products]).length === 0
  const rows = differenceRows(products, keys)
  const chips: LeaderChip[] = rows.map((row) => ({
    key: row.key,
    winnerId: row.winnerId,
    winnerName: row.winnerId ? spokenName(row.winnerId, readingsOf(products)) : null,
    fair,
  }))

  const wins = new Map<string, number>()
  for (const product of products) wins.set(product.id, 0)
  for (const row of rows) {
    if (!row.winnerId) continue
    wins.set(row.winnerId, (wins.get(row.winnerId) ?? 0) + 1)
  }

  let top = 0
  for (const count of wins.values()) top = Math.max(top, count)
  const leaderIds = top === 0 ? [] : products.filter((product) => wins.get(product.id) === top).map((product) => product.id)
  const names = leaderIds.map((id) => spokenName(id, readingsOf(products)))
  const n = keys.length
  const biggest = biggestGap(rows)
  const gap = gapClause(biggest, products)

  let sentence: string
  if (n === 0) {
    sentence = "No indicators are shown."
  } else if (leaderIds.length === 0) {
    sentence = `These products are about the same on the ${n} ${indicatorWord(n)} shown.`
  } else if (leaderIds.length === 1) {
    const lead = `${names[0]} is lower on ${top} of ${n} ${indicatorWord(n)}`
    sentence = gap ? `${lead}, ${gap}.` : `${lead}.`
  } else {
    const lead = `${joinNames(names)} each lead on ${top} of ${n} ${indicatorWord(n)}`
    sentence = gap ? `${lead}, ${gap}.` : `${lead}.`
  }

  return {
    fair,
    activeCount: n,
    leaderIds,
    wins: top,
    biggestKey: biggest?.key ?? null,
    sentence: withBasis(sentence, fair),
    chips,
  }
}

/** Chip badges follow every indicator, including ones turned off on the charts. */
export function leaderChips(products: readonly Product[], keys: readonly IndicatorKey[]): LeaderChip[] {
  return leaderSummary(products, keys).chips
}
