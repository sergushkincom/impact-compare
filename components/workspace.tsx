"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { motion, useReducedMotion } from "motion/react"

import { AppHeader } from "@/components/header"
import { CompareDialog } from "@/components/compare-dialog"
import { ComparisonView } from "@/components/comparison-view"
import { ProductProfile } from "@/components/product-profile"
import { SiteFooter } from "@/components/site-footer"
import { getProduct, products } from "@/data/seed"
import type { IndicatorKey } from "@/data/types"
import { comparisonHref, comparisonToCsv, resolveComparison } from "@/lib/compare"

function subscribeHydration() {
  return () => {}
}

/** False during SSR and hydration, true after. Keeps the first paint visible. */
function useHydrated() {
  return useSyncExternalStore(subscribeHydration, () => true, () => false)
}

export function Workspace({
  baseId,
  withIds,
  shown,
}: {
  baseId: string
  withIds: string[]
  shown: IndicatorKey[]
}) {
  const base = getProduct(baseId)
  const router = useRouter()
  const reduce = useReducedMotion()
  const hydrated = useHydrated()
  const [open, setOpen] = useState(false)
  const scroller = useRef<HTMLElement>(null)
  const viewKey = withIds.length ? `compare-${baseId}-${withIds.join("-")}` : `profile-${baseId}`

  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [viewKey])

  if (!base) return null
  const product = base

  const set = resolveComparison(product, withIds, getProduct)
  const comparing = set.length > 1

  function confirm(ids: string[]) {
    router.push(comparisonHref(product.id, ids, shown))
    setOpen(false)
  }

  function setBaseline(newBaseId: string) {
    const remaining = set.map((item) => item.id).filter((id) => id !== newBaseId)
    router.push(comparisonHref(newBaseId, remaining, shown))
  }

  // Replaces the address instead of adding to history, so Back still leaves the comparison.
  function showIndicators(next: IndicatorKey[]) {
    window.history.replaceState(null, "", comparisonHref(product.id, withIds, next))
  }

  function exportCsv() {
    const csv = comparisonToCsv(set)
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `relative-${set.map((product) => product.id).join("-")}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <AppHeader
        product={product}
        comparing={comparing}
        onCompare={() => setOpen(true)}
        onExport={comparing ? exportCsv : undefined}
      />
      <main id="content" ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto">
        <motion.div
          key={comparing ? `compare-${set.map((item) => item.id).join("-")}` : `profile-${product.id}`}
          initial={!hydrated || reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {comparing ? (
            <ComparisonView
              products={set}
              catalogue={products}
              active={shown}
              onActiveChange={showIndicators}
              onSetBaseline={setBaseline}
            />
          ) : (
            <ProductProfile product={product} catalogue={products} />
          )}
        </motion.div>
      </main>
      <SiteFooter />
      <CompareDialog
        open={open}
        onOpenChange={setOpen}
        base={product}
        catalogue={products}
        selectedIds={withIds}
        onConfirm={confirm}
      />
    </div>
  )
}
