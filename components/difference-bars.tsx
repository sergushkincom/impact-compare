"use client"

import { useMemo } from "react"

import { SERIES_COLOR } from "@/components/charts"
import { Card } from "@/components/ui/card"
import type { IndicatorKey, Product } from "@/data/types"
import { indicatorMeta } from "@/data/types"
import { differenceExtent, differenceRows, spokenName, type DifferenceRow } from "@/lib/difference"
import { cn } from "@/lib/utils"

const GROW_STAGGER_MS = 40

const ROW_GRID =
  "grid grid-cols-1 items-center gap-x-4 gap-y-1 sm:grid-cols-[9.5rem_minmax(0,1fr)_minmax(12rem,18rem)]"

export function DifferenceBlock({
  products,
  keys,
}: {
  products: Product[]
  keys: readonly IndicatorKey[]
}) {
  const rows = useMemo(() => differenceRows(products, keys), [products, keys])
  const max = rows.reduce((peak, row) => Math.max(peak, row.magnitude ?? 0), 0)
  const fair = rows.every((row) => row.fair)
  const pairKey = products.map((product) => product.id).join("|")
  const readings = products.map((product) => ({ id: product.id, name: product.name, value: 0 }))

  return (
    <section className="flex flex-col gap-3" aria-labelledby="difference-heading" data-fair={fair ? "true" : "false"}>
      <div className="flex flex-col gap-1">
        <h2 id="difference-heading" className="text-base font-medium">
          Difference
        </h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Each bar grows from the centre toward the product that does better. The words are the size of the gap.
          {fair
            ? " Under one percent, the products are about the same."
            : " The declarations are not on the same basis, so nothing here is a win."}
        </p>
      </div>
      <Card className="px-3 py-3">
        <div className={cn(ROW_GRID, "mb-3 text-xs text-muted-foreground")}>
          <span aria-hidden className="hidden sm:block" />
          <div className="flex items-center justify-between gap-3">
            <SideName index={0} name={spokenName(products[0].id, readings)} />
            <span className="flex flex-wrap justify-end gap-x-3 gap-y-1">
              {products.slice(1).map((product, index) => (
                <SideName
                  key={product.id}
                  index={index + 1}
                  name={spokenName(product.id, readings)}
                  align="end"
                />
              ))}
            </span>
          </div>
          <span aria-hidden className="hidden sm:block" />
        </div>
        <ul key={pairKey} className="flex flex-col gap-3" data-pair={pairKey}>
          {rows.map((row, index) => (
            <DifferenceBar
              key={row.key}
              row={row}
              index={index}
              extent={differenceExtent(row.magnitude, max)}
              winnerIndex={products.findIndex((product) => product.id === row.winnerId)}
            />
          ))}
        </ul>
      </Card>
    </section>
  )
}

function SideName({
  name,
  index,
  align = "start",
}: {
  name: string
  index: number
  align?: "start" | "end"
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", align === "end" && "flex-row-reverse")}>
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: SERIES_COLOR[index] }} />
      {name}
    </span>
  )
}

function DifferenceBar({
  row,
  index,
  extent,
  winnerIndex,
}: {
  row: DifferenceRow
  index: number
  extent: number
  winnerIndex: number
}) {
  const meta = indicatorMeta(row.key)
  const showBar = row.side !== "center" && extent > 0

  return (
    <li data-indicator={row.key} className={ROW_GRID}>
      <p className="text-xs text-muted-foreground">{meta.name}</p>
      <div className="relative h-4">
        <div aria-hidden className="absolute inset-y-0 left-1/2 z-10 w-px -translate-x-1/2 bg-foreground/70" />
        {showBar ? (
          <div
            className={cn(
              "absolute top-1/2 h-2 -translate-y-1/2",
              row.side === "left" ? "right-1/2" : "left-1/2",
            )}
            style={{ width: `${extent * 50}%` }}
          >
            <div
              className={cn("difference-bar h-full w-full rounded-full", !row.fair && "bg-worse")}
              data-side={row.side}
              data-fair={row.fair ? "true" : "false"}
              style={{
                background: row.fair && winnerIndex >= 0 ? SERIES_COLOR[winnerIndex] : undefined,
                transformOrigin: row.side === "left" ? "right center" : "left center",
                animationDelay: `${index * GROW_STAGGER_MS}ms`,
              }}
            />
          </div>
        ) : null}
      </div>
      <p
        className={cn(
          "min-w-0 text-sm leading-snug",
          row.side === "center" && "text-muted-foreground",
          row.side !== "center" && row.fair && "text-success",
          row.side !== "center" && !row.fair && "text-worse",
        )}
      >
        {row.label.split(" · ").map((part, partIndex) =>
          partIndex === 0 ? (
            <span key={part}>{part}</span>
          ) : (
            <span key={part} className="mt-0.5 block">
              {" · "}
              {part}
            </span>
          ),
        )}
      </p>
    </li>
  )
}
