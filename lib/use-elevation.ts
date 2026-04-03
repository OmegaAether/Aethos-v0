import { create } from "zustand"

export type ElevationPhase = "IDLE" | "DROP" | "SINGULARITY" | "ERUPTION" | "ELEVATED"

/** Ghost trace (dim afterimage) fades out after this many completed elevations. */
export const GHOST_TRACE_MAX_SHOWS = 3

const STORAGE_KEY = "aethos-elevation-count"

interface ElevationState {
  phase: ElevationPhase
  rawText: string
  elevatedText: string
  magnitude: number
  isElevating: boolean
  /** Completed elevation count (hydrated from localStorage). */
  elevationCompleteCount: number
  hydrationDone: boolean
  hydrateFromStorage: () => void
  triggerElevation: (text: string) => Promise<void>
  reset: () => void
}

// Simulated network delay to test elasticity
const randomDelay = (min: number, max: number) =>
  new Promise((res) => setTimeout(res, Math.random() * (max - min) + min))

const delay = (ms: number) => new Promise((res) => setTimeout(res, ms))

function readStoredCount(): number {
  if (typeof window === "undefined") return 0
  const raw = localStorage.getItem(STORAGE_KEY)
  const n = raw ? parseInt(raw, 10) : 0
  return Number.isFinite(n) && n >= 0 ? n : 0
}

function writeStoredCount(n: number) {
  if (typeof window === "undefined") return
  localStorage.setItem(STORAGE_KEY, String(n))
}

export const useElevation = create<ElevationState>((set, get) => ({
  phase: "IDLE",
  rawText: "",
  elevatedText: "",
  magnitude: 3,
  isElevating: false,
  elevationCompleteCount: 0,
  hydrationDone: false,

  hydrateFromStorage: () => {
    if (get().hydrationDone) return
    set({ elevationCompleteCount: readStoredCount(), hydrationDone: true })
  },

  triggerElevation: async (text: string) => {
    if (get().isElevating || !text.trim()) return

    if (!get().hydrationDone) {
      set({ elevationCompleteCount: readStoredCount(), hydrationDone: true })
    }

    const mockedElevatedText =
      text.length > 5
        ? text.charAt(0).toUpperCase() + text.slice(1) + (text.endsWith(".") ? "" : ".")
        : "Enhanced query complete."

    const mockMagnitude = Math.floor(Math.random() * 5) + 1

    set({
      isElevating: true,
      rawText: text,
      elevatedText: mockedElevatedText,
      magnitude: mockMagnitude,
      phase: "DROP",
    })

    await delay(700)
    set({ phase: "SINGULARITY" })

    await randomDelay(1200, 3500)

    set({ phase: "ERUPTION" })

    await delay(1000)

    const prev = get().elevationCompleteCount
    const next = prev + 1
    writeStoredCount(next)

    set({
      phase: "ELEVATED",
      isElevating: false,
      elevationCompleteCount: next,
    })
  },

  reset: () => {
    set({
      phase: "IDLE",
      rawText: "",
      elevatedText: "",
      magnitude: 3,
      isElevating: false,
    })
  },
}))

export function selectShowGhostTrace(s: ElevationState): boolean {
  return s.elevationCompleteCount < GHOST_TRACE_MAX_SHOWS
}
