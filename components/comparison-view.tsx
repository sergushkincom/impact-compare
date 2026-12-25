"use client"

import { useEffect, useMemo, useState } from "react"

import { IndicatorRadar, SERIES_COLOR, StageChart } from "@/components/charts"
import { DifferenceBlock } from "@/components/difference-bars"
import { CopyComparisonLink } from "@/components/copy-comparison-link"
import { LeaderBadge, LeaderSummaryCard } from "@/components/leader-summary"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  CATEGORY_LABEL,
  INDICATOR_KEYS,
  INDICATORS,
  LIBRARY_LABEL,
  indicatorMeta,
  type IndicatorKey,
  type Product,
  unitFor,
} from "@/data/types"
import { percentDelta, warningCopy } from "@/lib/compare"
import { differenceRows, spokenName } from "@/lib/difference"
import { deltaWord, formatNumber, formatPercent, formatQuantity } from "@/lib/format"
import { leaderSummary } from "@/lib/leader"
import { cn } from "@/lib/utils"

export function ComparisonView({
  products,
  catalogue,
  onSetBaseline,
}: {
  products: Product[]
  catalogue: Product[]
  onSetBaseline: (id: string) => void
}) {
  const [active, setActive] = useState<IndicatorKey[]>([...INDICATOR_KEYS])
  const [lit, setLit] = useState<IndicatorKey | null>(null)
  const base = products[0]
  const warning = warningCopy(products)
  const activeIndicators = useMemo(
    () => INDICATORS.filter((indicator) => active.includes(indicator.key)),
    [active],
  )
  const summary = useMemo(() => leaderSummary(products, active), [products, active])
  const chipLeaders = useMemo(
    () => differenceRows(products, INDICATOR_KEYS),
    [products],
  )
  const chipReadings = useMemo(
    () => products.map((product) => ({ id: product.id, name: product.name, value: 0 })),
    [products],
  )

  useEffect(() => {
    if (!lit) return
    const timer = window.setTimeout(() => setLit(null), 420)
    return () => window.clearTimeout(timer)
  }, [lit])

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-medium tracking-tight">Comparison</h1>
          <CopyComparisonLink />
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {products.length} products. Percentages are against {base.name}. A minus is lower impact.
          {warning
            ? " Read them only with the warning — the declarations are not on the same basis."
            : " Category, declared unit and method match, so the ranking is fair within A1–A3."}
        </p>
      </div>

      {warning ? (
        <div className="surface-in">
          <Alert>
            <AlertTitle>{warning.title}</AlertTitle>
            <AlertDescription>{warning.body}</AlertDescription>
          </Alert>
        </div>
      ) : null}

      <ul className={cn("grid gap-3", products.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
        {products.map((product, index) => (
          <li key={product.id}>
            <Card className="h-full px-3 py-3">
              <div className="flex items-start gap-2">
                <span
                  aria-hidden
                  className="mt-1 size-2.5 shrink-0 rounded-full"
                  style={{ background: SERIES_COLOR[index] }}
                />
                <div className="min-w-0 flex flex-col gap-1">
                  <p className="text-sm font-medium leading-snug">{product.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{product.id}</p>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="secondary">{CATEGORY_LABEL[product.category]}</Badge>
                    <Badge variant="outline">{LIBRARY_LABEL[product.library]}</Badge>
                    {index === 0 ? <Badge variant="outline">Base</Badge> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    per {product.declaredUnit} · {product.method}
                  </p>
                  {index === 0 ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="mt-0.5 h-auto self-start px-1.5 py-1 text-xs font-normal text-muted-foreground"
                      aria-label={`Set as baseline for ${product.name}`}
                      onClick={() => onSetBaseline(product.id)}
                    >
                      Set as baseline
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <LeaderSummaryCard products={products} summary={summary} />

      <DifferenceBlock products={products} keys={active} />

      <section className="flex flex-col gap-3" aria-labelledby="deltas-heading">
        <h2 id="deltas-heading" className="text-base font-medium">
          Against {base.name}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {activeIndicators.map((indicator) => (
            <div
              key={indicator.key}
              className={cn("metric-swap", lit === indicator.key && "metric-lit")}
            >
              <MetricTile indicator={indicator.key} products={products} />
            </div>
          ))}
        </div>
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]" aria-labelledby="radar-heading">
        <div className="flex flex-col gap-3">
          <h2 id="radar-heading" className="text-base font-medium">
            Indicators, overlaid
          </h2>
          <Card className="px-2 py-4">
            <IndicatorRadar products={products} keys={active} mode="comparison" catalogue={catalogue} />
          </Card>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-base font-medium">Show</h2>
          <ToggleGroup
            multiple
            orientation="vertical"
            value={active}
            onValueChange={(next) => {
              const ordered = INDICATOR_KEYS.filter((key) => next.includes(key))
              if (ordered.length === 0) return
              const changed =
                ordered.find((key) => !active.includes(key)) ??
                active.find((key) => !ordered.includes(key)) ??
                null
              setActive(ordered)
              setLit(changed)
            }}
            spacing={1}
            className="w-full min-w-0 flex-col items-stretch"
            aria-label="Indicators on the comparison"
          >
            {INDICATORS.map((indicator) => {
              const row = chipLeaders.find((item) => item.key === indicator.key)
              const winnerIndex = products.findIndex((product) => product.id === row?.winnerId)
              return (
                <ToggleGroupItem
                  key={indicator.key}
                  value={indicator.key}
                  aria-label={
                    row?.winnerId
                      ? `${indicator.name}, ${spokenName(row.winnerId, chipReadings)} leads`
                      : indicator.name
                  }
                  variant="outline"
                  data-metric={indicator.key}
                  data-lit={lit === indicator.key ? "true" : undefined}
                  className="indicator-chip h-auto w-full min-w-0 justify-start gap-2 py-1.5 whitespace-normal"
                >
                  <span className="shrink-0">{indicator.short}</span>
                  <span className="min-w-0 truncate text-muted-foreground">{indicator.name}</span>
                  <LeaderBadge
                    name={row?.winnerId ? spokenName(row.winnerId, chipReadings) : null}
                    seriesIndex={winnerIndex}
                    fair={row?.fair ?? true}
                  />
                </ToggleGroupItem>
              )
            })}
          </ToggleGroup>
          <p className="text-xs leading-relaxed text-muted-foreground">
            At least one stays on. Turning an indicator off removes it from the difference, the radar, the tiles and the stage charts.
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="gap-heading">
        <div className="flex flex-col gap-1">
          <h2 id="gap-heading" className="text-base font-medium">
            Where the difference comes from
          </h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Each chart is one indicator, so kilograms of CO2e are never drawn on the same axis as a trace gas. A1 is raw materials, A2 transport to the plant, A3 manufacturing.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {activeIndicators.map((indicator) => (
            <Card
              key={indicator.key}
              className={cn("metric-swap h-full px-3 py-3", lit === indicator.key && "metric-lit")}
            >
              <StageChart products={products} indicator={indicator.key} />
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}

function MetricTile({
  indicator,
  products,
}: {
  indicator: IndicatorKey
  products: Product[]
}) {
  const base = products[0]
  const meta = indicatorMeta(indicator)
  return (
    <Card className="h-full px-3 py-3">
      <p className="text-xs text-muted-foreground">{meta.name}</p>
      <p className="mt-1 text-2xl font-medium tabular-nums tracking-tight">
        {formatNumber(base.totals[indicator])}
      </p>
      <p className="text-xs text-muted-foreground">
        {unitFor(indicator, base.method)} · {base.name}
      </p>
      <ul className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
        {products.slice(1).map((product, index) => {
          const delta = percentDelta(base.totals[indicator], product.totals[indicator])
          const word = deltaWord(delta)
          const sameBasis =
            product.declaredUnit === base.declaredUnit &&
            product.method === base.method &&
            product.category === base.category
          return (
            <li key={product.id} className="flex flex-col gap-0.5">
              <p className="truncate text-xs text-muted-foreground">{product.name}</p>
              <p className="text-sm tabular-nums">
                {formatQuantity(product.totals[indicator], unitFor(indicator, product.method))}
              </p>
              <p
                className={cn(
                  "text-xs tabular-nums",
                  !sameBasis && "text-worse",
                  sameBasis && word === "lower" && "text-success",
                  sameBasis && word === "higher" && "text-worse",
                  sameBasis && (word === "same" || word === "n/a") && "text-muted-foreground",
                )}
              >
                <span className="font-medium">{formatPercent(delta)}</span>{" "}
                {word === "n/a" ? "no percentage" : `${word} than ${base.name}`}
                {!sameBasis ? " · not the same basis" : ""}
              </p>
              <span className="sr-only">Series {index + 2}</span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
