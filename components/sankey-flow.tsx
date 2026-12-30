"use client"

// Link ribbons, node bars, and the source-to-target fade are adapted from
// EvilCharts Sankey (https://evilcharts.com/docs/recharts/sankey-chart),
// MIT, Copyright (c) 2026 Gurbinder.

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react"
import { useReducedMotion } from "motion/react"
import {
  Layer,
  Sankey,
  Tooltip,
  type SankeyLinkProps,
  type SankeyNodeProps,
} from "recharts"

import { SERIES_COLOR } from "@/components/charts"
import { Card } from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  INDICATORS,
  STAGE_LABEL,
  indicatorMeta,
  type IndicatorKey,
  type Product,
} from "@/data/types"
import { formatNumber, formatQuantity } from "@/lib/format"
import {
  impactSankey,
  sankeyIndicator,
  sankeyStageTotal,
  type SankeyFlow,
  type SankeyFlowLink,
  type SankeyFlowNode,
} from "@/lib/sankey"
import { cn } from "@/lib/utils"

type Hover =
  | { type: "node"; name: string }
  | { type: "link"; source: string; target: string }
  | null

function useElementSize<T extends HTMLElement>(fallback: { width: number; height: number }) {
  const ref = useRef<T>(null)
  const [size, setSize] = useState(fallback)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect) return
      const width = Math.floor(rect.width)
      const height = Math.floor(rect.height)
      setSize((current) =>
        current.width === width && current.height === height ? current : { width, height },
      )
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

function linkPath(
  sourceX: number,
  targetX: number,
  sourceY: number,
  targetY: number,
  sourceControlX: number,
  targetControlX: number,
  linkWidth: number,
) {
  const half = Math.max(linkWidth, 1) / 2
  return `M${sourceX},${sourceY - half}
    C${sourceControlX},${sourceY - half} ${targetControlX},${targetY - half} ${targetX},${targetY - half}
    L${targetX},${targetY + half}
    C${targetControlX},${targetY + half} ${sourceControlX},${sourceY + half} ${sourceX},${sourceY + half}
    Z`
}

function isLit(hover: Hover, sourceName: string, targetName: string) {
  if (!hover) return true
  if (hover.type === "node") return hover.name === sourceName || hover.name === targetName
  return hover.source === sourceName && hover.target === targetName
}

function nodeLit(hover: Hover, name: string, links: SankeyFlowLink[], nodes: SankeyFlowNode[]) {
  if (!hover) return true
  if (hover.type === "node") {
    if (hover.name === name) return true
    return links.some((link) => {
      const source = nodes[link.source]?.name
      const target = nodes[link.target]?.name
      return (
        (source === hover.name && target === name) || (target === hover.name && source === name)
      )
    })
  }
  return hover.source === name || hover.target === name
}

function FlowNode({
  x,
  y,
  width,
  height,
  payload,
  hover,
  flow,
  compact,
  unit,
  onHover,
}: SankeyNodeProps & {
  hover: Hover
  flow: SankeyFlow
  compact: boolean
  unit: string
  onHover: (next: Hover) => void
}) {
  const node = payload as unknown as SankeyFlowNode & { value?: number }
  const lit = nodeLit(hover, node.name, flow.links, flow.nodes)
  const series = node.kind === "product" ? SERIES_COLOR[node.seriesIndex] : "var(--muted-foreground)"
  const stageValue = node.kind === "stage" ? sankeyStageTotal(flow, node.stage) : node.drawnTotal
  const labelX = node.kind === "stage" ? x - 10 : x + width + 10
  const anchor = node.kind === "stage" ? "end" : "start"
  const title = node.kind === "stage" ? `${node.stage} ${node.label}` : node.name
  const figure =
    node.kind === "product"
      ? formatQuantity(node.signedTotal, unit)
      : formatQuantity(stageValue, unit)

  return (
    <Layer>
      <rect
        x={x}
        y={y}
        width={width}
        height={Math.max(height, 1)}
        rx={3}
        ry={3}
        fill={series}
        fillOpacity={lit ? 0.95 : 0.22}
        className="sankey-node outline-none"
        tabIndex={0}
        role="img"
        aria-label={`${title}, ${figure}`}
        onMouseEnter={() => onHover({ type: "node", name: node.name })}
        onMouseLeave={() => onHover(null)}
        onFocus={() => onHover({ type: "node", name: node.name })}
        onBlur={() => onHover(null)}
      />
      <text
        x={labelX}
        y={y + height / 2 - (compact ? 0 : 7)}
        textAnchor={anchor}
        dominantBaseline="middle"
        className={cn("fill-foreground font-medium", compact ? "text-[10px]" : "text-[11px]")}
        opacity={lit ? 1 : 0.38}
        style={{ pointerEvents: "none" }}
      >
        {compact && node.kind === "product"
          ? formatNumber(node.signedTotal)
          : compact && node.kind === "stage"
            ? node.stage
            : title}
      </text>
      {compact ? null : (
        <text
          x={labelX}
          y={y + height / 2 + 8}
          textAnchor={anchor}
          dominantBaseline="middle"
          className="fill-muted-foreground font-mono text-[10px] tabular-nums"
          opacity={lit ? 0.9 : 0.32}
          style={{ pointerEvents: "none" }}
        >
          {figure}
        </text>
      )}
    </Layer>
  )
}

function FlowLink({
  sourceX,
  targetX,
  sourceY,
  targetY,
  sourceControlX,
  targetControlX,
  linkWidth,
  index,
  payload,
  chartId,
  hover,
  onHover,
}: SankeyLinkProps & {
  chartId: string
  hover: Hover
  onHover: (next: Hover) => void
}) {
  const sourceName = payload.source.name
  const targetName = payload.target.name
  const extra = payload as typeof payload & {
    seriesIndex?: number
    stage?: string
    productId?: string
  }
  const seriesIndex = extra.seriesIndex ?? 0
  const lit = isLit(hover, sourceName, targetName)
  const gradientId = `${chartId}-link-${index}`

  return (
    <Layer>
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--muted-foreground)" stopOpacity={0.34} />
          <stop offset="42%" stopColor={SERIES_COLOR[seriesIndex] ?? SERIES_COLOR[0]} stopOpacity={0.5} />
          <stop offset="100%" stopColor={SERIES_COLOR[seriesIndex] ?? SERIES_COLOR[0]} stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <path
        d={linkPath(
          sourceX,
          targetX,
          sourceY,
          targetY,
          sourceControlX,
          targetControlX,
          linkWidth,
        )}
        fill={`url(#${gradientId})`}
        fillOpacity={lit ? 1 : 0.16}
        className="sankey-link"
        data-stage={extra.stage}
        data-product={extra.productId}
        onMouseEnter={() => onHover({ type: "link", source: sourceName, target: targetName })}
        onMouseLeave={() => onHover(null)}
      />
    </Layer>
  )
}

function FlowTip({
  active,
  payload,
  unit,
  products,
}: {
  active?: boolean
  payload?: Array<{ payload?: Record<string, unknown> }>
  unit: string
  products: Product[]
}) {
  if (!active || !payload?.length) return null
  const item = unwrapTip(payload[0]?.payload)
  if (!item) return null

  const source = item.source as { name?: string } | undefined
  const target = item.target as { name?: string } | undefined
  if (source?.name && target?.name) {
    const stage =
      typeof item.stage === "string"
        ? STAGE_LABEL[item.stage as keyof typeof STAGE_LABEL]
        : source.name
    const value = Number(item.signed ?? item.value)
    return (
      <TipCard>
        <p className="font-medium">
          {stage} → {target.name}
        </p>
        <p>
          <span className="text-muted-foreground">Band. </span>
          {formatQuantity(value, unit)}
        </p>
      </TipCard>
    )
  }

  const name = String(item.name ?? "")
  const product = products.find((entry) => entry.name === name)
  if (product) {
    return (
      <TipCard>
        <p className="font-medium">{product.name}</p>
        <p>
          <span className="text-muted-foreground">Total. </span>
          {formatQuantity(Number(item.signedTotal), unit)}
        </p>
      </TipCard>
    )
  }

  return (
    <TipCard>
      <p className="font-medium">{name}</p>
      <p>
        <span className="text-muted-foreground">Across these products. </span>
        {formatQuantity(Number(item.value), unit)}
      </p>
    </TipCard>
  )
}

function unwrapTip(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  if (record.source && record.target) return record
  if (record.kind === "stage" || record.kind === "product") return record
  if (record.payload && typeof record.payload === "object") {
    return unwrapTip(record.payload)
  }
  return record
}

function TipCard({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-44 gap-1 rounded-lg bg-popover px-2.5 py-2 text-xs text-popover-foreground ring-1 ring-foreground/10">
      {children}
    </div>
  )
}

function omissionCopy(flow: SankeyFlow, unit: string) {
  if (flow.omitted.length === 0) return null
  const parts = flow.omitted.map((item) => {
    const stage = STAGE_LABEL[item.stage].toLowerCase()
    return `${item.productName} ${stage} ${formatQuantity(item.signed, unit)}`
  })
  const list =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
  return `${list}. A band cannot be negative, so that stored carbon is left off the flow. The signed total is still on the product, and the stage bars keep the sign.`
}

export function SankeyFlowChart({
  products,
  active,
}: {
  products: Product[]
  active: IndicatorKey[]
}) {
  const reduce = useReducedMotion()
  const chartId = useId().replace(/:/g, "")
  const [preferred, setPreferred] = useState<IndicatorKey | null>(null)
  const [hover, setHover] = useState<Hover>(null)
  const indicator = sankeyIndicator(active, preferred)
  const [frame, size] = useElementSize<HTMLDivElement>({ width: 640, height: 360 })
  const flow = useMemo(
    () => (indicator ? impactSankey(products, indicator) : null),
    [products, indicator],
  )
  const meta = indicator ? indicatorMeta(indicator) : null
  const compact = size.width < 560
  const chartHeight = products.length === 3 ? 400 : 348
  const margin = compact
    ? { top: 18, right: 52, bottom: 18, left: 40 }
    : { top: 22, right: 176, bottom: 22, left: 148 }

  if (!indicator || !flow || !meta) return null

  const note = omissionCopy(flow, flow.unit)
  const pairKey = `${products.map((product) => product.id).join("|")}|${indicator}`

  return (
    <Card className="px-3 py-3">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">{meta.name}</p>
            <p className="text-xs text-muted-foreground">
              {flow.mixedUnit
                ? "Units differ — see the warning"
                : `${flow.unit} per declared unit`}
            </p>
          </div>
          <ToggleGroup
            value={[indicator]}
            onValueChange={(next) => {
              const chosen = next[0]
              if (chosen && active.includes(chosen as IndicatorKey)) {
                setPreferred(chosen as IndicatorKey)
              }
            }}
            spacing={1}
            className="flex-wrap justify-start"
            aria-label="Indicator on the flow chart"
          >
            {INDICATORS.filter((item) => active.includes(item.key)).map((item) => (
              <ToggleGroupItem
                key={item.key}
                value={item.key}
                aria-label={`Flow ${item.short}`}
                variant="outline"
                size="sm"
              >
                {item.short}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        {flow.links.length === 0 ? (
          <p className="rounded-xl bg-card px-4 py-8 text-center text-sm text-muted-foreground ring-1 ring-foreground/10">
            Every stage on this indicator is zero or a credit, so there is no flow to draw.
          </p>
        ) : (
          <div
            ref={frame}
            className={cn("sankey-flow w-full max-w-full overflow-hidden", reduce && "sankey-flow-static")}
            style={{ height: chartHeight }}
            data-sankey={indicator}
            data-motion={reduce ? "instant" : "fade"}
          >
            <Sankey
              key={pairKey}
              width={Math.max(size.width, 1)}
              height={chartHeight}
              data={flow}
              nodePadding={products.length === 3 ? 22 : 28}
              nodeWidth={12}
              linkCurvature={0.52}
              iterations={48}
              sort={false}
              align="justify"
              verticalAlign="justify"
              margin={margin}
              node={(props) => (
                <FlowNode
                  {...props}
                  hover={hover}
                  flow={flow}
                  compact={compact}
                  unit={flow.unit}
                  onHover={setHover}
                />
              )}
              link={(props) => (
                <FlowLink {...props} chartId={chartId} hover={hover} onHover={setHover} />
              )}
            >
              <Tooltip
                content={<FlowTip unit={flow.unit} products={products} />}
                isAnimationActive={!reduce}
              />
            </Sankey>
          </div>
        )}

        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {products.map((product, index) => (
            <li key={product.id} className="flex items-center gap-2 text-xs">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: SERIES_COLOR[index] }}
              />
              <span>{product.name}</span>
            </li>
          ))}
        </ul>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Band width is the stage contribution. Hover a band or a node to follow that flow.
        </p>
        {note ? <p className="text-xs leading-relaxed text-muted-foreground">{note}</p> : null}

        <table className="sr-only">
          <caption>
            {meta.name} flowing from each stage into each product
          </caption>
          <thead>
            <tr>
              <th scope="col">Stage</th>
              {products.map((product) => (
                <th key={product.id} scope="col">
                  {product.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(["A1", "A2", "A3"] as const).map((stage) => (
              <tr key={stage}>
                <th scope="row">
                  {stage} {STAGE_LABEL[stage]}
                </th>
                {products.map((product) => (
                  <td key={product.id}>
                    {formatQuantity(product.stages[stage][indicator], flow.unit)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Total</th>
              {products.map((product) => (
                <td key={product.id}>{formatQuantity(product.totals[indicator], flow.unit)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  )
}
