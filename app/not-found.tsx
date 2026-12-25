import type { Metadata } from "next"
import Link from "next/link"

import { SiteFooter } from "@/components/site-footer"
import { DEFAULT_PRODUCT_ID } from "@/data/seed"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Product not found",
  description: "That address is not one of the twenty fictional declarations.",
}

export default function NotFound() {
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <main id="content" className="surface-in relative mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-4 overflow-y-auto px-4 py-24">
        <h1 className="text-2xl font-medium tracking-tight">That product is not in the library</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The address does not match a fictional declaration. The catalogue is the twenty products shipped with this prototype.
        </p>
        <Button render={<Link href={`/products/${DEFAULT_PRODUCT_ID}`} />} className="w-fit">
          Open Nordic C30/37
        </Button>
      </main>
      <SiteFooter />
    </div>
  )
}
