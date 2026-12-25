import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"

import { ProductScreen } from "@/components/product-screen"
import { getProduct, products } from "@/data/seed"

export function generateStaticParams() {
  return products.map((product) => ({ id: product.id }))
}

// Static export: every product page is a file built ahead of time. The
// `?with=` comparison is read in the browser, so the head tags describe the
// product and the site share card stays the preview image.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const product = getProduct(id)
  if (!product) {
    return {
      title: "Product not found",
      description: "That address is not one of the twenty fictional declarations.",
    }
  }
  return {
    title: product.name,
    description: product.summary,
  }
}

function ProductFallback() {
  return (
    <main id="content" className="mx-auto flex h-dvh w-full max-w-6xl flex-col gap-3 overflow-y-auto px-4 py-8">
      <div className="h-4 w-28 rounded-md bg-muted motion-safe:animate-pulse" />
      <div className="h-40 rounded-xl bg-muted motion-safe:animate-pulse" />
      <p className="text-sm text-muted-foreground">Loading the declaration…</p>
    </main>
  )
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const product = getProduct(id)
  if (!product) notFound()
  return (
    <Suspense fallback={<ProductFallback />}>
      <ProductScreen baseId={product.id} />
    </Suspense>
  )
}
