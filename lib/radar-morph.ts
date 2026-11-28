/** A vertex of the radar outline. `cx`/`cy` are the chart centre when known. */
export type RadarVertex = {
  x: number
  y: number
  cx?: number
  cy?: number
}

export type PlanePoint = {
  x: number
  y: number
}

/** Short enough to read as one move, long enough to see the outline change. */
export const RADAR_MORPH_MS = 420

export function easeOutCubic(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t
  return 1 - (1 - x) ** 3
}

export function radarCenter(points: readonly RadarVertex[]): PlanePoint {
  for (const point of points) {
    if (typeof point.cx === "number" && typeof point.cy === "number") {
      return { x: point.cx, y: point.cy }
    }
  }
  if (points.length === 0) return { x: 0, y: 0 }
  let x = 0
  let y = 0
  for (const point of points) {
    x += point.x
    y += point.y
  }
  return { x: x / points.length, y: y / points.length }
}

function hypot(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by)
}

/** True when every vertex sits on the other outline, in the same order. */
export function radarPointsNear(
  from: readonly RadarVertex[],
  to: readonly RadarVertex[],
  epsilon = 0.5,
): boolean {
  if (from.length !== to.length) return false
  for (let index = 0; index < from.length; index += 1) {
    if (Math.abs(from[index].x - to[index].x) > epsilon) return false
    if (Math.abs(from[index].y - to[index].y) > epsilon) return false
  }
  return true
}

/**
 * Scale-free outline. A resize keeps the key; a different score does not.
 * Angles are sorted so vertex order does not matter.
 */
export function radarGeometryKey(points: readonly RadarVertex[], center: PlanePoint): string {
  if (points.length === 0) return ""
  let max = 0
  const polar = points.map((point) => {
    const dx = point.x - center.x
    const dy = point.y - center.y
    const radius = Math.hypot(dx, dy)
    if (radius > max) max = radius
    return { angle: Math.atan2(dy, dx), radius }
  })
  const scale = max || 1
  polar.sort((a, b) => a.angle - b.angle)
  return polar
    .map((point) => `${point.angle.toFixed(3)}:${(point.radius / scale).toFixed(3)}`)
    .join("|")
}

/** Snap on reduced motion, first paint, resize, and an outline that did not change. */
export function radarMorphMode(
  from: readonly RadarVertex[],
  to: readonly RadarVertex[],
  reduce: boolean,
): "snap" | "morph" {
  if (reduce || from.length === 0 || to.length === 0) return "snap"
  if (radarPointsNear(from, to)) return "snap"
  const fromCenter = radarCenter(from)
  const toCenter = radarCenter(to)
  if (hypot(fromCenter.x, fromCenter.y, toCenter.x, toCenter.y) > 0.5) return "snap"
  if (radarGeometryKey(from, fromCenter) === radarGeometryKey(to, toCenter)) return "snap"
  return "morph"
}

function normalizeAngle(angle: number): number {
  const tau = Math.PI * 2
  const wrapped = angle % tau
  return wrapped < 0 ? wrapped + tau : wrapped
}

function sameAngle(a: number, b: number): boolean {
  const delta = Math.abs(normalizeAngle(a) - normalizeAngle(b))
  return Math.min(delta, Math.PI * 2 - delta) < 1e-3
}

function radiusOnRay(point: PlanePoint, center: PlanePoint, dirX: number, dirY: number): number | null {
  const dx = point.x - center.x
  const dy = point.y - center.y
  const distance = dx * dirX + dy * dirY
  const cross = dx * dirY - dy * dirX
  if (distance < 1e-6 || Math.abs(cross) > 1e-3) return null
  return distance
}

/** Radius of a closed polyline along a ray from `center`. */
export function radarRadiusAt(
  points: readonly PlanePoint[],
  center: PlanePoint,
  angle: number,
): number {
  if (points.length === 0) return 0
  const dirX = Math.cos(angle)
  const dirY = Math.sin(angle)
  let best = 0
  for (const point of points) {
    const radial = radiusOnRay(point, center, dirX, dirY)
    if (radial != null && radial > best) best = radial
  }
  for (let index = 0; index < points.length; index += 1) {
    const start = points[index]
    const end = points[(index + 1) % points.length]
    const sideX = end.x - start.x
    const sideY = end.y - start.y
    const denom = dirX * sideY - dirY * sideX
    if (Math.abs(denom) < 1e-9) continue
    const originX = start.x - center.x
    const originY = start.y - center.y
    const distance = (originX * sideY - originY * sideX) / denom
    const along = (originX * dirY - originY * dirX) / denom
    if (distance < -1e-6 || along < -1e-6 || along > 1 + 1e-6) continue
    if (distance > best) best = distance
  }
  return best
}

function sampleAngles(
  from: readonly PlanePoint[],
  to: readonly PlanePoint[],
  center: PlanePoint,
): number[] {
  const angles: number[] = []
  for (const point of [...from, ...to]) {
    const angle = normalizeAngle(Math.atan2(point.y - center.y, point.x - center.x))
    if (angles.some((existing) => sameAngle(existing, angle))) continue
    angles.push(angle)
  }
  angles.sort((a, b) => a - b)
  return angles
}

/**
 * Linear blend of the two outlines. `t` is 0 at `from` and 1 at `to`.
 * Vertices are sampled by angle, so a dropped axis shrinks instead of
 * handing its corner to the next indicator.
 */
export function morphRadarPoints(
  from: readonly PlanePoint[],
  to: readonly PlanePoint[],
  t: number,
  center: PlanePoint,
): PlanePoint[] {
  if (to.length === 0) return []
  if (from.length === 0 || t >= 1) return to.map((point) => ({ x: point.x, y: point.y }))
  if (t <= 0) return from.map((point) => ({ x: point.x, y: point.y }))
  return sampleAngles(from, to, center).map((angle) => {
    const radius =
      radarRadiusAt(from, center, angle) +
      (radarRadiusAt(to, center, angle) - radarRadiusAt(from, center, angle)) * t
    return {
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    }
  })
}

function coord(value: number): string {
  return String(Math.round(value * 100) / 100)
}

export function radarPath(points: readonly PlanePoint[]): string {
  if (points.length === 0) return ""
  const [first, ...rest] = points
  const lines = rest.map((point) => `L${coord(point.x)},${coord(point.y)}`).join("")
  return `M${coord(first.x)},${coord(first.y)}${lines}Z`
}
