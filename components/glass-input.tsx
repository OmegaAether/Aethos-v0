"use client"

import { useState, useRef, useEffect, useLayoutEffect } from "react"
import { motion } from "framer-motion"
import { ArrowRight, RotateCcw } from "lucide-react"
import { useElevation, selectShowGhostTrace } from "../lib/use-elevation"

export function GlassInput() {
  const [isFocused, setIsFocused] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isPressing, setIsPressing] = useState(false)
  const [value, setValue] = useState("")
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })

  const phase = useElevation((s) => s.phase)
  const rawText = useElevation((s) => s.rawText)
  const elevatedText = useElevation((s) => s.elevatedText)
  const isElevating = useElevation((s) => s.isElevating)
  const reset = useElevation((s) => s.reset)
  const triggerElevation = useElevation((s) => s.triggerElevation)
  const hydrateFromStorage = useElevation((s) => s.hydrateFromStorage)
  const showGhostTrace = useElevation(selectShowGhostTrace)

  const isActive = isFocused || isHovered
  const revealRaw = phase === "ELEVATED" && (isHovered || isPressing)

  useLayoutEffect(() => {
    hydrateFromStorage()
  }, [hydrateFromStorage])

  const handleSubmit = () => {
    if (phase === "ELEVATED") return
    if (value.trim() && !isElevating) {
      triggerElevation(value)
    }
  }

  const handleStartOver = () => {
    reset()
    setValue("")
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSubmit()
    }
  }

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setDimensions({ width: rect.width, height: rect.height })
      }
    }

    updateDimensions()
    window.addEventListener("resize", updateDimensions)
    return () => window.removeEventListener("resize", updateDimensions)
  }, [])

  const { width, height } = dimensions
  const radius = height / 2
  const perimeter = width > 0 ? 2 * (width - height) + 2 * Math.PI * radius : 0

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full max-w-lg mx-auto"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false)
        setIsPressing(false)
      }}
      onPointerDown={(e) => {
        if (phase === "ELEVATED" && e.button === 0) setIsPressing(true)
      }}
      onPointerUp={() => setIsPressing(false)}
      onPointerCancel={() => setIsPressing(false)}
    >
      <motion.div
        className="absolute inset-0 rounded-full"
        animate={{
          boxShadow: isActive
            ? "0 0 25px 1px rgba(255,255,255,0.12), 0 0 50px 3px rgba(255,255,255,0.04)"
            : "0 0 0px 0px rgba(255,255,255,0)",
        }}
        transition={{ duration: 0.3 }}
      />

      <div className="relative overflow-hidden rounded-full">
        {width > 0 && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="traceGradient" gradientUnits="userSpaceOnUse">
                <motion.stop
                  offset="0%"
                  animate={{
                    stopColor: isActive
                      ? "rgba(255,255,255,0.9)"
                      : "rgba(255,255,255,0.6)",
                  }}
                />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>

            <rect
              x="0.5"
              y="0.5"
              width={width - 1}
              height={height - 1}
              rx={radius}
              ry={radius}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />

            <motion.rect
              x="0.5"
              y="0.5"
              width={width - 1}
              height={height - 1}
              rx={radius}
              ry={radius}
              fill="none"
              stroke="url(#traceGradient)"
              strokeWidth={isActive ? "1.5" : "1"}
              strokeLinecap="round"
              initial={{ strokeDashoffset: 0, opacity: 1 }}
              animate={{
                strokeDashoffset: isElevating ? 0 : -perimeter,
                opacity: isElevating ? 0.08 : 1,
                filter: isActive
                  ? "drop-shadow(0 0 6px rgba(255,255,255,0.8))"
                  : "drop-shadow(0 0 2px rgba(255,255,255,0.4))",
              }}
              transition={{
                strokeDashoffset: isElevating
                  ? { duration: 0.2 }
                  : { duration: 4, repeat: Infinity, ease: "linear" },
                opacity: { duration: 0.35 },
                filter: { duration: 0.3 },
              }}
              style={{
                strokeDasharray: `${perimeter * 0.15} ${perimeter * 0.85}`,
              }}
            />
          </svg>
        )}

        <motion.div
          className="absolute inset-0 bg-[#0a0a0a]"
          animate={{
            opacity: revealRaw ? 0.42 : 1,
          }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />

        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        <div className="relative flex items-center gap-3 pl-6 pr-2 py-3 min-h-[48px]">
          {phase === "IDLE" ? (
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Define your objective"
              className="flex-1 w-full bg-transparent text-white/90 placeholder:text-white/30 text-sm outline-none font-light tracking-wide"
            />
          ) : (
            <div
              className="flex-1 relative w-full min-h-[20px] overflow-hidden"
              style={{ perspective: "800px" }}
            >
              {(phase === "DROP" || phase === "SINGULARITY") && (
                <motion.div
                  key="raw-sink"
                  initial={{ opacity: 1, y: 0, scaleY: 1, filter: "blur(0px)" }}
                  animate={
                    phase === "DROP"
                      ? {
                          opacity: 0.38,
                          y: 14,
                          scaleY: 1.14,
                          skewX: "-2deg",
                          filter: "blur(1.5px)",
                        }
                      : {
                          opacity: 0.1,
                          y: 22,
                          scaleY: 1.18,
                          skewX: "-3deg",
                          filter: "blur(4px)",
                        }
                  }
                  transition={
                    phase === "DROP"
                      ? { duration: 0.68, ease: [0.32, 0, 0.67, 1] }
                      : { duration: 0.45, ease: "easeOut" }
                  }
                  style={{ transformOrigin: "center top" }}
                  className="absolute inset-x-0 top-0 text-white/90 text-sm font-light tracking-wide text-left truncate select-none"
                >
                  {rawText}
                </motion.div>
              )}

              {(phase === "ERUPTION" || phase === "ELEVATED") && (
                <>
                  {phase === "ERUPTION" && showGhostTrace && (
                    <motion.div
                      initial={{ opacity: 0.06, y: 0, filter: "blur(1px)" }}
                      animate={{ opacity: 0, y: 18 }}
                      transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-x-0 top-0 text-white text-sm font-light tracking-wide text-left truncate select-none pointer-events-none"
                    >
                      {rawText}
                    </motion.div>
                  )}

                  {phase === "ELEVATED" && (
                    <motion.div
                      initial={false}
                      animate={{
                        opacity: revealRaw ? 0.38 : 0,
                        filter: revealRaw ? "blur(2px)" : "blur(9px)",
                        y: revealRaw ? 3 : 10,
                      }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-x-0 top-0 text-white/55 text-sm font-light tracking-wide pointer-events-none text-left truncate select-none"
                    >
                      {rawText}
                    </motion.div>
                  )}

                  <motion.div
                    initial={{ opacity: 0, y: 22, filter: "blur(10px)" }}
                    animate={{
                      opacity: revealRaw ? 0.25 : 1,
                      y: 0,
                      filter: revealRaw ? "blur(2px)" : "blur(0px)",
                    }}
                    transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-x-0 top-0 text-white text-sm font-light tracking-wide text-left truncate select-none"
                  >
                    {elevatedText}
                  </motion.div>
                </>
              )}
            </div>
          )}

          {phase === "ELEVATED" ? (
            <motion.button
              type="button"
              onClick={handleStartOver}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Start over"
              title="New thought"
              className="flex items-center justify-center w-10 h-10 rounded-full shrink-0 bg-white/10 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              onClick={handleSubmit}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              disabled={isElevating}
              className={`flex items-center justify-center w-10 h-10 rounded-full transition-colors shrink-0 ${
                isElevating
                  ? "bg-transparent text-white/0 pointer-events-none"
                  : "bg-white/10 text-white/70 hover:bg-white/15 hover:text-white/90 cursor-pointer"
              }`}
            >
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          )}
        </div>
      </div>

      {phase === "ELEVATED" && showGhostTrace && (
        <p className="mt-3 text-center text-[11px] text-white/25 font-light tracking-[0.2em] uppercase select-none">
          Hold or hover to see the original beneath the surface
        </p>
      )}
    </motion.div>
  )
}
