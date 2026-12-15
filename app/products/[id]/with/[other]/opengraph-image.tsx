import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { notFound } from "next/navigation"
import { ImageResponse } from "next/og"

import { products } from "@/data/seed"
import { shareCard, type ShareAxis, type ShareCard, type ShareRow } from "@/lib/share"

export const alt = "Relative comparison of two declarations. Every figure is fictional."
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"
// Static export: the card is drawn once at build time.
export const dynamic = "force-static"

/** Every pair the card can draw, so each image exists as a file in `out`. */
export function generateStaticParams() {
  return products.flatMap((base) =>
    products
      .filter((other) => other.id !== base.id && shareCard(base.id, other.id))
      .map((other) => ({ id: base.id, other: other.id })),
  )
}

const BG = "#0d0d0d"
const FG = "#fafafa"
const MUTED = "#a4a4a4"
const MARK = "#9ad8cc"
const SERIES_1 = "#7fe2ba"
const SERIES_2 = "#80bdfb"
const LOWER = "#4ac777"
const HIGHER = "#f79c40"
const PANE = "#1a1a1a"
const HAIRLINE = "rgba(255,255,255,0.10)"
const TRACK = "rgba(255,255,255,0.08)"
const GRID = "rgba(255,255,255,0.16)"

const BAR = 176

function tone(word: ShareRow["word"]): string {
  if (word === "lower") return LOWER
  if (word === "higher") return HIGHER
  return MUTED
}

function headlineSize(longer: number): number {
  if (longer <= 14) return 46
  if (longer <= 20) return 36
  if (longer <= 26) return 30
  return 26
}

function Mark({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="8" fill="none" stroke={MARK} strokeWidth="1.6" />
      <circle cx="16" cy="16" r="2.1" fill={MARK} />
      <path
        d="M16 8.5 V16 L22 19"
        fill="none"
        stroke={MARK}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Bar({ value, color }: { value: number; color: string }) {
  const width = Math.max(8, Math.round(value * BAR))
  return (
    <div
      style={{
        display: "flex",
        width: BAR,
        height: 7,
        borderRadius: 99,
        background: TRACK,
      }}
    >
      <div style={{ width, height: 7, borderRadius: 99, background: color }} />
    </div>
  )
}

function unitLabel(row: ShareRow): string {
  if (row.baseUnit === row.otherUnit) return row.baseUnit
  return `${row.baseUnit} / ${row.otherUnit}`
}

function Metric({ row, sameBasis }: { row: ShareRow; sameBasis: boolean }) {
  const verdict = sameBasis ? `${row.percent} ${row.word}` : `${row.percent} · not the same basis`
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 18, color: MUTED }}>{row.name}</span>
          <span style={{ fontSize: 14, color: MUTED }}>· {unitLabel(row)}</span>
        </div>
        <span style={{ fontSize: 18, fontWeight: 500, color: sameBasis ? tone(row.word) : HIGHER }}>
          {verdict}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, width: BAR }}>
          <span style={{ fontSize: 36, fontWeight: 500, letterSpacing: -1, color: FG }}>{row.baseText}</span>
          <Bar value={row.baseBar} color={SERIES_1} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, width: BAR }}>
          <span style={{ fontSize: 36, fontWeight: 500, letterSpacing: -1, color: FG }}>{row.otherText}</span>
          <Bar value={row.otherBar} color={SERIES_2} />
        </div>
      </div>
    </div>
  )
}

const RADAR_W = 260
const RADAR_H = 196
const CX = 130
const CY = 96
const RIM = 62

function polar(index: number, count: number, radius: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count
  return {
    x: CX + Math.cos(angle) * radius,
    y: CY + Math.sin(angle) * radius,
    angle,
  }
}

function coord(value: number): string {
  return String(Math.round(value * 10) / 10)
}

function outline(scores: readonly number[]): string {
  return scores
    .map((score, index) => {
      const point = polar(index, scores.length, RIM * Math.min(1, Math.max(0, score)))
      return `${coord(point.x)},${coord(point.y)}`
    })
    .join(" ")
}

function Radar({ axes }: { axes: ShareAxis[] }) {
  const count = axes.length
  return (
    <div style={{ display: "flex", position: "relative", width: RADAR_W, height: RADAR_H }}>
      <svg width={RADAR_W} height={RADAR_H} viewBox={`0 0 ${RADAR_W} ${RADAR_H}`}>
        {[1, 0.66, 0.33].map((scale) => (
          <polygon
            key={scale}
            points={axes
              .map((_, index) => {
                const point = polar(index, count, RIM * scale)
                return `${coord(point.x)},${coord(point.y)}`
              })
              .join(" ")}
            fill="none"
            stroke={GRID}
            strokeWidth="1"
          />
        ))}
        {axes.map((axis, index) => {
          const point = polar(index, count, RIM)
          return (
            <line
              key={axis.key}
              x1={CX}
              y1={CY}
              x2={point.x}
              y2={point.y}
              stroke={GRID}
              strokeWidth="1"
            />
          )
        })}
        <polygon points={outline(axes.map((axis) => axis.base))} fill="rgba(127,226,186,0.28)" stroke={SERIES_1} strokeWidth="2" />
        <polygon points={outline(axes.map((axis) => axis.other))} fill="rgba(128,189,251,0.22)" stroke={SERIES_2} strokeWidth="2" />
      </svg>
      {axes.map((axis, index) => {
        const point = polar(index, count, RIM + 16)
        const cos = Math.cos(point.angle)
        const justify = cos > 0.35 ? "flex-start" : cos < -0.35 ? "flex-end" : "center"
        return (
          <div
            key={axis.key}
            style={{
              position: "absolute",
              left: point.x - 28,
              top: point.y - 8,
              width: 56,
              display: "flex",
              justifyContent: justify,
              fontSize: 12,
              color: MUTED,
            }}
          >
            {axis.short}
          </div>
        )
      })}
    </div>
  )
}

function Identity({
  name,
  id,
  color,
  base,
}: {
  name: string
  id: string
  color: string
  base?: boolean
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 10, height: 10, borderRadius: 99, background: color }} />
        <span style={{ fontSize: 20, fontWeight: 500 }}>{name}</span>
        {base ? (
          <span
            style={{
              fontSize: 13,
              color: MUTED,
              border: `1px solid ${HAIRLINE}`,
              borderRadius: 999,
              padding: "2px 8px",
            }}
          >
            Base
          </span>
        ) : null}
      </div>
      <span style={{ fontSize: 14, color: MUTED }}>{id}</span>
    </div>
  )
}

function Card({ card }: { card: ShareCard }) {
  const nameSize = headlineSize(Math.max(card.baseName.length, card.otherName.length))
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: BG,
        color: FG,
        fontFamily: "Geist",
      }}
    >
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          padding: "40px 48px",
          gap: 36,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 430,
            height: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                width: 48,
                height: 48,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(255,255,255,0.04)",
                border: `1px solid ${HAIRLINE}`,
              }}
            >
              <Mark px={28} />
            </div>
            <span style={{ fontSize: 28, fontWeight: 500, letterSpacing: -0.6 }}>Relative</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 14, letterSpacing: 1.2, color: MUTED }}>
              {card.sameBasis ? `${card.category.toUpperCase()} · PER ${card.declaredUnit}` : "NOT THE SAME BASIS"}
            </span>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                marginTop: 12,
                fontSize: nameSize,
                fontWeight: 500,
                letterSpacing: -1.2,
                lineHeight: 1.05,
              }}
            >
              <span>{card.baseName}</span>
              <span style={{ color: MUTED, marginTop: 4, fontSize: 22 }}>against</span>
              <span style={{ marginTop: 4 }}>{card.otherName}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 8 }}>
              <Radar axes={card.axes} />
              <span style={{ fontSize: 14, color: MUTED, marginTop: -4 }}>
                Closer to the centre is lower impact.
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ fontSize: 16, color: MUTED, lineHeight: 1.35 }}>
              {card.sameBasis
                ? `${card.method} · modules A1–A3. A minus is lower impact.`
                : "Modules A1–A3. These percentages are not a ranking."}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 28, height: 2, background: MARK }} />
              <span style={{ fontSize: 18, fontWeight: 500 }}>Every figure is fictional.</span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 638,
            height: "100%",
            borderRadius: 22,
            background: PANE,
            border: `1px solid ${HAIRLINE}`,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16), 0 18px 40px rgba(0,0,0,0.45)",
            padding: "22px 32px 18px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Identity name={card.baseName} id={card.baseId} color={SERIES_1} base />
            <Identity name={card.otherName} id={card.otherId} color={SERIES_2} />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flexGrow: 1,
              marginTop: 18,
            }}
          >
            {card.rows.map((row, index) => (
              <div key={row.key} style={{ display: "flex", flexDirection: "column" }}>
                {index > 0 ? <div style={{ height: 1, background: HAIRLINE, marginBottom: 12 }} /> : null}
                <Metric row={row} sameBasis={card.sameBasis} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string; other: string }>
}) {
  const { id, other } = await params
  const card = shareCard(id, other)
  if (!card) notFound()

  const [regular, medium] = await Promise.all([
    readFile(join(process.cwd(), "app/fonts/GeistSans-Regular.ttf")),
    readFile(join(process.cwd(), "app/fonts/GeistSans-Medium.ttf")),
  ])

  return new ImageResponse(<Card card={card} />, {
    ...size,
    fonts: [
      { name: "Geist", data: regular, weight: 400, style: "normal" },
      { name: "Geist", data: medium, weight: 500, style: "normal" },
    ],
  })
}
