"use client"

import { SERIES_COLOR } from "@/components/charts"
import { Card } from "@/components/ui/card"
import type { Product } from "@/data/types"
import type { LeaderSummary } from "@/lib/leader"
import { cn } from "@/lib/utils"

export function LeaderSummaryCard({
  products,
  summary,
}: {
  products: Product[]
  summary: LeaderSummary
}) {
  const leaderIndex = products.findIndex((product) => product.id === summary.leaderIds[0])

  return (
    <section aria-labelledby="leader-heading">
      <Card
        className="px-3 py-3"
        data-fair={summary.fair ? "true" : "false"}
        data-leader={summary.leaderIds[0] ?? ""}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="leader-heading" className="text-base font-medium">
              Who is leading
            </h2>
            {summary.fair && leaderIndex >= 0 ? (
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: SERIES_COLOR[leaderIndex] }}
              />
            ) : null}
          </div>
          <p
            className={cn(
              "max-w-3xl text-sm leading-relaxed",
              summary.fair ? "text-foreground" : "text-worse",
            )}
          >
            {summary.sentence}
          </p>
        </div>
      </Card>
    </section>
  )
}

export function LeaderBadge({
  name,
  seriesIndex,
  fair,
}: {
  name: string | null
  seriesIndex: number
  fair: boolean
}) {
  const label = name ?? "Same"
  return (
    <span
      data-slot="leader-badge"
      className={cn(
        "ml-auto inline-flex h-5 max-w-[7.5rem] shrink-0 items-center gap-1 truncate rounded-4xl border px-1.5 text-[10px] font-medium tracking-wide",
        fair && name && "border-transparent bg-muted text-foreground",
        (!fair || !name) && "border-border text-muted-foreground",
        !fair && "text-worse",
      )}
    >
      {name && seriesIndex >= 0 ? (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full"
          style={{ background: fair ? SERIES_COLOR[seriesIndex] : "currentColor" }}
        />
      ) : null}
      <span className="truncate">{label}</span>
    </span>
  )
}
