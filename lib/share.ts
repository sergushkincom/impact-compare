import { getProduct } from "@/data/seed"
import {
  CATEGORY_LABEL,
  INDICATOR_KEYS,
  indicatorMeta,
  unitFor,
  type IndicatorKey,
} from "@/data/types"
import { axisScore, comparabilityIssues, HEADLINE_KEYS, percentDelta } from "@/lib/compare"
import { deltaWord, formatNumber, formatPercent } from "@/lib/format"

/** The address the live site is shared as. */
export const SITE_ORIGIN = "https://impact-compare.vercel.app"

/** Nordic C30/37, the product the app opens on. */
export const SHARE_BASE_ID = "hv-c30-089"

/** Meridian C30/37, the public ready-mix the demo compares it with. */
export const SHARE_OTHER_ID = "mx-c30-441"

export const SHARE_TITLE = "Relative — Nordic against Meridian"

export const SHARE_DESCRIPTION =
  "Global warming is higher, water is lower. Same cubic metre, same method. Every figure is fictional."

export const SHARE_IMAGE_ALT =
  "Relative. Nordic C30/37 against Meridian C30/37: global warming is higher, water is lower. Every figure is fictional."

export type ShareWord = ReturnType<typeof deltaWord>

export type ShareRow = {
  key: IndicatorKey
  name: string
  unit: string
  baseText: string
  otherText: string
  percent: string
  word: ShareWord
  /** Bar length, 0–1, against the larger of the two totals. */
  baseBar: number
  otherBar: number
  /** Unit under the base product's method. */
  baseUnit: string
  /** Unit under the other product's method. */
  otherUnit: string
}

/** One radar axis. 0 is the centre (lowest in the pair), 1 is the rim. */
export type ShareAxis = {
  key: IndicatorKey
  short: string
  base: number
  other: number
}

export type ShareCard = {
  baseName: string
  otherName: string
  baseId: string
  otherId: string
  category: string
  declaredUnit: string
  method: string
  /** Category, declared unit, and method all match, so a percent is a ranking. */
  sameBasis: boolean
  rows: ShareRow[]
  axes: ShareAxis[]
}

/** Path of the generated card for one pair. Ids are the catalogue ids. */
export function pairImagePath(baseId: string, otherId: string): string {
  return `/products/${baseId}/with/${otherId}/opengraph-image`
}

export function pairTitle(card: ShareCard): string {
  return `Relative — ${card.baseName} against ${card.otherName}`
}

function spoken(word: ShareWord): string {
  return word === "same" ? "the same" : word
}

function figureLine(label: string, row: ShareRow | undefined): string | null {
  if (!row || row.word === "n/a") return null
  return `${label} is ${spoken(row.word)}`
}

/** Open Graph description for a pair. Words come from the catalogue totals. */
export function pairDescription(card: ShareCard): string {
  const fictional = "Every figure is fictional."
  if (!card.sameBasis) return `Not the same basis. ${fictional}`
  const lines = [
    figureLine("Global warming", card.rows.find((row) => row.key === "gwp")),
    figureLine("Water", card.rows.find((row) => row.key === "wdp")),
  ].filter((line): line is string => line !== null)
  const basis = `${card.method}, per ${card.declaredUnit}.`
  return [...(lines.length > 0 ? [`${lines.join(". ")}.`] : []), basis, fictional].join(" ")
}

export function pairAlt(card: ShareCard): string {
  const fictional = "Every figure is fictional."
  const who = `Relative. ${card.baseName} against ${card.otherName}`
  if (!card.sameBasis) return `${who}. Not the same basis. ${fictional}`
  const gwp = card.rows.find((row) => row.key === "gwp")
  const water = card.rows.find((row) => row.key === "wdp")
  if (gwp && water && gwp.word !== "n/a" && water.word !== "n/a") {
    return `${who}: global warming is ${spoken(gwp.word)}, water is ${spoken(water.word)}. ${fictional}`
  }
  return `${who}. ${fictional}`
}

/**
 * Figures for a two-product card. With no arguments, the site card:
 * Nordic C30/37 against Meridian C30/37. Any other pair is read from the
 * catalogue. Unknown ids, or a product compared with itself, return null.
 */
export function shareCard(): ShareCard
export function shareCard(baseId: string, otherId: string): ShareCard | null
export function shareCard(baseId = SHARE_BASE_ID, otherId = SHARE_OTHER_ID): ShareCard | null {
  const base = getProduct(baseId)
  const other = getProduct(otherId)
  const sitePair = baseId === SHARE_BASE_ID && otherId === SHARE_OTHER_ID
  if (!base || !other) {
    if (sitePair) {
      throw new Error("The share card needs Nordic C30/37 and Meridian C30/37 in the catalogue.")
    }
    return null
  }
  if (base.id === other.id) return null

  const rows: ShareRow[] = HEADLINE_KEYS.map((key) => {
    const meta = indicatorMeta(key)
    const baseValue = base.totals[key]
    const otherValue = other.totals[key]
    const delta = percentDelta(baseValue, otherValue)
    const peak = Math.max(Math.abs(baseValue), Math.abs(otherValue))
    const bar = (value: number) => (peak === 0 ? 0 : Math.abs(value) / peak)
    return {
      key,
      name: meta.name,
      unit: unitFor(key, base.method),
      baseUnit: unitFor(key, base.method),
      otherUnit: unitFor(key, other.method),
      baseText: formatNumber(baseValue),
      otherText: formatNumber(otherValue),
      percent: formatPercent(delta),
      word: deltaWord(delta),
      baseBar: bar(baseValue),
      otherBar: bar(otherValue),
    }
  })

  const axes: ShareAxis[] = INDICATOR_KEYS.map((key) => {
    const values = [base.totals[key], other.totals[key]]
    const baseScore = axisScore(values[0], values)
    const otherScore = axisScore(values[1], values)
    if (baseScore === null || otherScore === null) {
      throw new Error(`No radar scale for ${key} on ${base.id} against ${other.id}.`)
    }
    return {
      key,
      short: indicatorMeta(key).short,
      base: baseScore,
      other: otherScore,
    }
  })

  return {
    baseName: base.name,
    otherName: other.name,
    baseId: base.id,
    otherId: other.id,
    category: CATEGORY_LABEL[base.category],
    declaredUnit: base.declaredUnit,
    method: base.method,
    sameBasis: comparabilityIssues([base, other]).length === 0,
    rows,
    axes,
  }
}
