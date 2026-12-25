"use client"

import { Download, GitCompare } from "lucide-react"
import Link from "next/link"

import { ThemeSwitch } from "@/components/theme-switch"
import { Button } from "@/components/ui/button"
import { CATEGORY_LABEL, type Product } from "@/data/types"

export function AppHeader({
  product,
  comparing,
  onCompare,
  onExport,
}: {
  product: Product
  comparing: boolean
  onCompare: () => void
  onExport?: () => void
}) {
  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-border bg-background">
      <div className="mx-auto flex min-h-14 w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:h-14 sm:flex-nowrap sm:py-0">
        <Link href={`/products/${product.id}`} className="flex items-center gap-2 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <span aria-hidden className="size-2.5 rounded-full bg-series-1" />
          <span className="text-sm font-medium tracking-tight">Relative</span>
        </Link>
        <p className="hidden min-w-0 truncate text-sm text-muted-foreground sm:block">
          <span className="text-foreground">{product.name}</span>
          {comparing ? (
            <span> · comparison</span>
          ) : (
            <span> · {CATEGORY_LABEL[product.category]}</span>
          )}
        </p>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeSwitch />
          {comparing && onExport ? (
            <Button variant="outline" onClick={onExport}>
              <Download data-icon="inline-start" />
              Export
            </Button>
          ) : null}
          {comparing ? (
            <Button variant="outline" render={<Link href={`/products/${product.id}`} />}>
              Profile
            </Button>
          ) : null}
          <Button onClick={onCompare}>
            <GitCompare data-icon="inline-start" />
            Compare
          </Button>
        </div>
      </div>
    </header>
  )
}
