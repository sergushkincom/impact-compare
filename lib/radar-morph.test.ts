import { describe, expect, it } from "vitest"

import {
  easeOutCubic,
  morphRadarPoints,
  radarGeometryKey,
  radarMorphMode,
  radarPath,
  radarRadiusAt,
  type RadarVertex,
} from "@/lib/radar-morph"

const center = { x: 0, y: 0 }

function at(points: RadarVertex[], cx = 0, cy = 0): RadarVertex[] {
  return points.map((point) => ({ ...point, cx, cy }))
}

describe("radarRadiusAt", () => {
  const diamond = [
    { x: 10, y: 0 },
    { x: 0, y: 10 },
    { x: -10, y: 0 },
    { x: 0, y: -10 },
  ]

  it("hits a vertex and an edge", () => {
    expect(radarRadiusAt(diamond, center, 0)).toBeCloseTo(10)
    expect(radarRadiusAt(diamond, center, Math.PI / 2)).toBeCloseTo(10)
    expect(radarRadiusAt(diamond, center, Math.PI / 4)).toBeCloseTo(10 / Math.SQRT2)
  })

  it("keeps a spike that shares its edge with the centre", () => {
    const spike = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]
    expect(radarRadiusAt(spike, center, 0)).toBeCloseTo(10)
    expect(radarRadiusAt(spike, center, Math.PI / 2)).toBeCloseTo(0)
  })
})

describe("morphRadarPoints", () => {
  const from = [
    { x: 10, y: 0 },
    { x: 0, y: 10 },
    { x: -10, y: 0 },
    { x: 0, y: -10 },
  ]
  const to = [
    { x: 20, y: 0 },
    { x: 0, y: 20 },
    { x: -20, y: 0 },
    { x: 0, y: -20 },
  ]

  it("keeps the ends exact", () => {
    expect(morphRadarPoints(from, to, 0, center)).toEqual(from)
    expect(morphRadarPoints(from, to, 1, center)).toEqual(to)
  })

  it("blends the radius halfway", () => {
    const mid = morphRadarPoints(from, to, 0.5, center)
    const east = mid.find((point) => Math.abs(point.y) < 1e-6 && point.x > 0)
    expect(east?.x).toBeCloseTo(15)
  })

  it("pulls a dropped axis in toward the centre", () => {
    const triangle = [
      { x: 10, y: 0 },
      { x: -10, y: 0 },
      { x: 0, y: -10 },
    ]
    const mid = morphRadarPoints(from, triangle, 0.5, center)
    const north = mid.find((point) => point.y > 0 && Math.abs(point.x) < 1e-6)
    expect(north?.y).toBeCloseTo(5)
    expect(morphRadarPoints(from, triangle, 1, center)).toEqual(triangle)
  })
})

describe("radarMorphMode", () => {
  const shape = at([
    { x: 10, y: 0 },
    { x: 0, y: 8 },
    { x: -6, y: 0 },
  ])

  it("snaps when motion is reduced or the outline is only resized", () => {
    const bigger = at(
      shape.map((point) => ({ x: point.x * 2, y: point.y * 2 })),
      0,
      0,
    )
    const moved = at(
      shape.map((point) => ({ x: point.x + 40, y: point.y + 12 })),
      40,
      12,
    )
    expect(radarMorphMode(shape, bigger, false)).toBe("snap")
    expect(radarMorphMode(shape, moved, false)).toBe("snap")
    expect(radarMorphMode(shape, at([{ x: 4, y: 0 }, { x: 0, y: 18 }, { x: -6, y: 0 }]), true)).toBe(
      "snap",
    )
  })

  it("morphs when a radius changes and the centre stays put", () => {
    const next = at([
      { x: 4, y: 0 },
      { x: 0, y: 8 },
      { x: -6, y: 0 },
    ])
    expect(radarGeometryKey(shape, { x: 0, y: 0 })).not.toBe(radarGeometryKey(next, { x: 0, y: 0 }))
    expect(radarMorphMode(shape, next, false)).toBe("morph")
  })
})

describe("radarPath", () => {
  it("closes the outline", () => {
    expect(radarPath([{ x: 1, y: 2 }, { x: 3.456, y: 4 }])).toBe("M1,2L3.46,4Z")
  })
})

describe("easeOutCubic", () => {
  it("starts flat and finishes at rest", () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
  })
})
