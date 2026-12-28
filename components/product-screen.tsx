"use client"

import { useSearchParams } from "next/navigation"

import { Workspace } from "@/components/workspace"
import { productIds } from "@/data/seed"
import { parseComparisonIds, parseShownIndicators } from "@/lib/compare"

/**
 * Reads `?with=` and `?show=` in the browser. The page is a static file, so the query
 * string never reaches a server.
 */
export function ProductScreen({ baseId }: { baseId: string }) {
  const searchParams = useSearchParams()
  const withIds = parseComparisonIds(baseId, searchParams.getAll("with"), productIds())
  const shown = parseShownIndicators(searchParams.getAll("show"))
  return <Workspace baseId={baseId} withIds={withIds} shown={shown} />
}
