import { describe, expect, it } from "vitest"

import { getProduct } from "@/data/seed"
import { STAGE_KEYS } from "@/data/types"
import { impactSankey, sankeyIndicator, sankeyStageTotal } from "@/lib/sankey"

const nordic = getProduct("hv-c30-089")!
const meridian = getProduct("mx-c30-441")!
const crosslam = getProduct("hv-clt-140")!
const glulam = getProduct("bg-glulam")!
const slab = getProduct("mx-slab-200")!

describe("impactSankey", () => {
  it("flows each positive stage into the matching product", () => {
    const flow = impactSankey([nordic, meridian], "gwp")
    expect(flow.nodes.filter((node) => node.kind === "stage").map((node) => node.name)).toEqual([
      "A1 Raw materials",
      "A2 Transport",
      "A3 Manufacturing",
    ])
    expect(flow.nodes.filter((node) => node.kind === "product").map((node) => node.name)).toEqual([
      "Nordic C30/37",
      "Meridian C30/37",
    ])
    expect(flow.links).toHaveLength(6)
    expect(flow.omitted).toHaveLength(0)
    expect(flow.mixedUnit).toBe(false)

    for (const product of [nordic, meridian]) {
      const drawn = STAGE_KEYS.reduce((sum, stage) => sum + product.stages[stage].gwp, 0)
      const node = flow.nodes.find(
        (item) => item.kind === "product" && item.productId === product.id,
      )
      expect(node?.kind).toBe("product")
      if (node?.kind === "product") {
        expect(node.drawnTotal).toBeCloseTo(drawn, 8)
        expect(node.signedTotal).toBeCloseTo(product.totals.gwp, 8)
      }
    }
  })

  it("sizes a band by that product's stage, so the thicker raw-materials band is Meridian", () => {
    const flow = impactSankey([nordic, meridian], "gwp")
    const nordicA1 = flow.links.find((link) => link.productId === nordic.id && link.stage === "A1")
    const meridianA1 = flow.links.find((link) => link.productId === meridian.id && link.stage === "A1")
    expect(nordicA1?.value).toBeCloseTo(nordic.stages.A1.gwp, 8)
    expect(meridianA1?.value).toBeCloseTo(meridian.stages.A1.gwp, 8)
    expect(meridianA1!.value).toBeGreaterThan(nordicA1!.value)
    expect(sankeyStageTotal(flow, "A1")).toBeCloseTo(nordic.stages.A1.gwp + meridian.stages.A1.gwp, 8)
  })

  it("leaves a negative timber stage off the bands and keeps the signed total", () => {
    const flow = impactSankey([crosslam, glulam], "gwp")
    expect(flow.nodes.some((node) => node.kind === "stage" && node.stage === "A1")).toBe(false)
    expect(flow.omitted.map((item) => `${item.productId}:${item.stage}`)).toEqual([
      "hv-clt-140:A1",
      "bg-glulam:A1",
    ])
    expect(flow.omitted.every((item) => item.signed < 0)).toBe(true)
    expect(flow.links.every((link) => link.value > 0)).toBe(true)
    expect(flow.links.every((link) => link.stage !== "A1")).toBe(true)

    const node = flow.nodes.find(
      (item) => item.kind === "product" && item.productId === crosslam.id,
    )
    expect(node?.kind).toBe("product")
    if (node?.kind === "product") {
      expect(node.signedTotal).toBeLessThan(0)
      expect(node.drawnTotal).toBeCloseTo(crosslam.stages.A2.gwp + crosslam.stages.A3.gwp, 8)
    }
  })

  it("still draws concrete raw materials when timber storage is in the same comparison", () => {
    const flow = impactSankey([nordic, crosslam], "gwp")
    expect(flow.nodes.some((node) => node.kind === "stage" && node.stage === "A1")).toBe(true)
    expect(flow.links.some((link) => link.productId === nordic.id && link.stage === "A1")).toBe(true)
    expect(flow.links.some((link) => link.productId === crosslam.id && link.stage === "A1")).toBe(
      false,
    )
    expect(flow.omitted).toHaveLength(1)
  })

  it("flags a unit mismatch without dropping the bands", () => {
    const flow = impactSankey([nordic, slab], "gwp")
    expect(flow.mixedUnit).toBe(true)
    expect(flow.links.length).toBeGreaterThan(0)
  })
})

describe("sankeyIndicator", () => {
  it("keeps the chosen indicator while it stays on", () => {
    expect(sankeyIndicator(["gwp", "wdp"], "wdp")).toBe("wdp")
  })

  it("falls back to global warming, then the first indicator left on", () => {
    expect(sankeyIndicator(["odp", "gwp", "wdp"], "ap")).toBe("gwp")
    expect(sankeyIndicator(["odp", "wdp"], "gwp")).toBe("odp")
    expect(sankeyIndicator([], "gwp")).toBeNull()
  })
})
