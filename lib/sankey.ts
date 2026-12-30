import {
  STAGE_KEYS,
  STAGE_LABEL,
  type IndicatorKey,
  type Product,
  type StageKey,
  unitFor,
} from "@/data/types"

export type SankeyStageNode = {
  name: string
  kind: "stage"
  stage: StageKey
  label: string
}

export type SankeyProductNode = {
  name: string
  kind: "product"
  productId: string
  seriesIndex: number
  /** Declared total, including a negative timber credit. */
  signedTotal: number
  /** Sum of the stages drawn as bands. Negative stages are left off. */
  drawnTotal: number
}

export type SankeyFlowNode = SankeyStageNode | SankeyProductNode

export type SankeyFlowLink = {
  source: number
  target: number
  /** Band width. Always the positive stage figure. */
  value: number
  signed: number
  stage: StageKey
  productId: string
  seriesIndex: number
}

export type SankeyOmission = {
  productId: string
  productName: string
  stage: StageKey
  signed: number
}

export type SankeyFlow = {
  nodes: SankeyFlowNode[]
  links: SankeyFlowLink[]
  omitted: SankeyOmission[]
  mixedUnit: boolean
  unit: string
}

/**
 * Stages on the left, products on the right. A band is one product's figure
 * for one stage. A negative stage (timber storing carbon) cannot be a band,
 * so it is listed in `omitted` and the signed total stays on the product node.
 */
export function impactSankey(products: Product[], indicator: IndicatorKey): SankeyFlow {
  const unit = unitFor(indicator, products[0]?.method ?? "")
  const mixedUnit =
    products.some((product) => unitFor(indicator, product.method) !== unit) ||
    products.some((product) => product.declaredUnit !== products[0]?.declaredUnit)
  const omitted: SankeyOmission[] = []

  const stageNodes: SankeyStageNode[] = []
  const stageIndex = new Map<StageKey, number>()
  for (const stage of STAGE_KEYS) {
    const drawn = products.some((product) => product.stages[stage][indicator] > 0)
    if (!drawn) continue
    stageIndex.set(stage, stageNodes.length)
    stageNodes.push({
      name: `${stage} ${STAGE_LABEL[stage]}`,
      kind: "stage",
      stage,
      label: STAGE_LABEL[stage],
    })
  }

  const productNodes: SankeyProductNode[] = products.map((product, seriesIndex) => {
    const drawnTotal = STAGE_KEYS.reduce((sum, stage) => {
      const signed = product.stages[stage][indicator]
      return signed > 0 ? sum + signed : sum
    }, 0)
    return {
      name: product.name,
      kind: "product",
      productId: product.id,
      seriesIndex,
      signedTotal: product.totals[indicator],
      drawnTotal,
    }
  })

  const links: SankeyFlowLink[] = []
  for (const [seriesIndex, product] of products.entries()) {
    for (const stage of STAGE_KEYS) {
      const signed = product.stages[stage][indicator]
      if (signed < 0) {
        omitted.push({
          productId: product.id,
          productName: product.name,
          stage,
          signed,
        })
        continue
      }
      if (signed === 0) continue
      const source = stageIndex.get(stage)
      if (source === undefined) continue
      links.push({
        source,
        target: stageNodes.length + seriesIndex,
        value: signed,
        signed,
        stage,
        productId: product.id,
        seriesIndex,
      })
    }
  }

  return {
    nodes: [...stageNodes, ...productNodes],
    links,
    omitted,
    mixedUnit,
    unit,
  }
}

/** Prefer the indicator already on the chart, then global warming, then the first one left on. */
export function sankeyIndicator(
  active: readonly IndicatorKey[],
  preferred: IndicatorKey | null,
): IndicatorKey | null {
  if (active.length === 0) return null
  if (preferred && active.includes(preferred)) return preferred
  if (active.includes("gwp")) return "gwp"
  return active[0]
}

export function sankeyStageTotal(flow: SankeyFlow, stage: StageKey): number {
  return flow.links
    .filter((link) => link.stage === stage)
    .reduce((sum, link) => sum + link.value, 0)
}
