"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { motion } from "motion/react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Copies the open comparison URL.
 *
 * The status swap — a drawn check, stacked labels so the width stays put,
 * a clipboard fallback, a polite live region, and an instant state when
 * motion is reduced — is adapted from the Copy Button in Interior (MIT):
 * https://github.com/ddoemonn/interior/blob/main/components/interior/copy-button.tsx
 */

const EASE = [0.22, 1, 0.36, 1] as const
const FADE = { duration: 0.22, ease: EASE } as const
const DRAW = { duration: 0.26, ease: EASE } as const
const INSTANT = { duration: 0 } as const
const RESET_MS = 2000

const LABEL = "Copy comparison link"
const COPIED_LABEL = "Link copied"
const ERROR_LABEL = "Couldn't copy"

type CopyStatus = "idle" | "copied" | "error"

const LABELS: Array<[CopyStatus, string]> = [
  ["idle", LABEL],
  ["copied", COPIED_LABEL],
  ["error", ERROR_LABEL],
]

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)")
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

function reducedMotionNow() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/** Same check the radar uses. Motion's own hook misses this media query in Chromium. */
function useReducedMotionPreference() {
  return useSyncExternalStore(subscribeReducedMotion, reducedMotionNow, () => false)
}

const ICON = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

function writeWithSelection(text: string): boolean {
  const area = document.createElement("textarea")
  area.value = text
  area.setAttribute("readonly", "")
  area.setAttribute("aria-hidden", "true")
  area.tabIndex = -1
  area.style.position = "fixed"
  area.style.top = "0"
  area.style.left = "0"
  area.style.opacity = "0"
  document.body.appendChild(area)

  const selection = document.getSelection()
  const previous = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null
  let ok = false
  try {
    area.select()
    ok = document.execCommand("copy")
  } catch {
    ok = false
  } finally {
    area.remove()
    if (selection && previous) {
      selection.removeAllRanges()
      selection.addRange(previous)
    }
  }
  return ok
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Permission or a non-secure context. Try the selection fallback.
  }
  return writeWithSelection(text)
}

function useCopyStatus() {
  const [status, setStatus] = useState<CopyStatus>("idle")
  const [ticket, setTicket] = useState(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (ticket === 0 || status === "idle") return
    const id = window.setTimeout(() => setStatus("idle"), RESET_MS)
    return () => window.clearTimeout(id)
  }, [ticket, status])

  const copy = useCallback(async (text: string) => {
    if (!text) return
    const ok = await writeClipboard(text)
    if (!mounted.current) return
    setStatus(ok ? "copied" : "error")
    setTicket((current) => current + 1)
  }, [])

  return { status, copy }
}

export function CopyComparisonLink() {
  const { status, copy } = useCopyStatus()
  const reduce = useReducedMotionPreference()
  const fade = reduce ? INSTANT : FADE
  const draw = reduce ? INSTANT : DRAW
  const announcement = status === "copied" ? COPIED_LABEL : status === "error" ? ERROR_LABEL : ""

  return (
    <div className="relative ml-auto shrink-0">
      <Button
        type="button"
        variant="outline"
        data-status={status}
        data-motion={reduce ? "instant" : "draw"}
        aria-label={LABEL}
        onClick={() => {
          void copy(window.location.href)
        }}
      >
        <span className="grid size-4 shrink-0" aria-hidden>
          <motion.svg
            {...ICON}
            className="col-start-1 row-start-1 size-4"
            initial={false}
            animate={{ opacity: status === "idle" ? 1 : 0, scale: reduce || status === "idle" ? 1 : 0.92 }}
            transition={fade}
          >
            <path d="M9 17H7A5 5 0 0 1 7 7h2" />
            <path d="M15 7h2a5 5 0 1 1 0 10h-2" />
            <path d="M8 12h8" />
          </motion.svg>
          <motion.svg
            {...ICON}
            className="col-start-1 row-start-1 size-4"
            initial={false}
            animate={{ opacity: status === "copied" ? 1 : 0, scale: reduce || status === "copied" ? 1 : 0.92 }}
            transition={fade}
          >
            <motion.path
              d="M20 6 9 17l-5-5"
              initial={false}
              animate={{ pathLength: status === "copied" ? 1 : 0 }}
              transition={draw}
            />
          </motion.svg>
          <motion.svg
            {...ICON}
            className="col-start-1 row-start-1 size-4 text-destructive"
            initial={false}
            animate={{ opacity: status === "error" ? 1 : 0, scale: reduce || status === "error" ? 1 : 0.92 }}
            transition={fade}
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </motion.svg>
        </span>
        <span aria-hidden className="grid">
          {LABELS.map(([key, text]) => (
            <motion.span
              key={key}
              initial={false}
              animate={
                reduce
                  ? { opacity: key === status ? 1 : 0, y: 0, filter: "blur(0px)" }
                  : key === status
                    ? { opacity: 1, y: 0, filter: "blur(0px)" }
                    : { opacity: 0, y: 3, filter: "blur(3px)" }
              }
              transition={fade}
              className={cn("col-start-1 row-start-1 whitespace-nowrap", key === "error" && "text-destructive")}
            >
              {text}
            </motion.span>
          ))}
        </span>
      </Button>
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</span>
    </div>
  )
}
