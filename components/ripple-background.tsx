"use client"

import { useEffect, useRef, useCallback } from "react"
import { useElevation } from "../lib/use-elevation"

const GRID_SIZE = 128
const DAMPING = 0.985
const TENSION = 0.018

export function RippleBackground() {
  const { phase, magnitude } = useElevation()
  const phaseRef = useRef(phase)
  const prevPhaseRef = useRef(phase)
  const magnitudeRef = useRef(magnitude)
  const eruptionSecondPulseAtRef = useRef<number | null>(null)
  const eruptionSecondPulseFiredRef = useRef(false)

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  useEffect(() => {
    magnitudeRef.current = magnitude
  }, [magnitude])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number | undefined>(undefined)

  const waveBuffer1 = useRef<Float32Array>(new Float32Array(GRID_SIZE * GRID_SIZE))
  const waveBuffer2 = useRef<Float32Array>(new Float32Array(GRID_SIZE * GRID_SIZE))
  const velocityBuffer = useRef<Float32Array>(new Float32Array(GRID_SIZE * GRID_SIZE))
  const starsRef = useRef<{ x: number; y: number; s: number; a: number; vx: number; vy: number; l: number }[]>([])

  const lastMousePos = useRef({ x: -1, y: -1 })
  const isMouseDown = useRef(false)

  // Cursor position for gravitational well injection (canvas DPR coordinates).
  // x/y are preserved on leave so the fade-out stays anchored at the last position.
  const cursorPosRef = useRef({ x: -1, y: -1, active: false })
  // Visual strength 0→1. Lerps to 1 when active, back to 0 on leave (~0.7s fade).
  const cursorStrengthRef = useRef(0)

  // Convert screen Y to grid Y (perspective: horizon = far = high gridY, bottom = near = low gridY)
  const screenToGridY = useCallback((screenY: number, horizonY: number, height: number) => {
    const waterZoneHeight = height - horizonY
    if (screenY <= horizonY) return GRID_SIZE - 1
    if (screenY >= height) return 0
    const normalizedY = (screenY - horizonY) / waterZoneHeight
    const t = Math.pow(normalizedY, 0.4)
    const gridY = Math.floor((1 - Math.pow(t, 0.5)) * (GRID_SIZE - 1))
    return Math.max(0, Math.min(GRID_SIZE - 1, gridY))
  }, [])

  const addRipple = useCallback((gridX: number, gridY: number, strength: number) => {
    const buffer = waveBuffer1.current
    const radiusX = 8
    const perspectiveScale = gridY / (GRID_SIZE - 1)
    const radiusY = Math.floor(8 + Math.pow(perspectiveScale, 1.2) * 45)
    const areaScale = 8 / radiusY
    const adjustedStrength = strength * Math.pow(areaScale, 0.6)

    for (let dy = -radiusY; dy <= radiusY; dy++) {
      for (let dx = -radiusX; dx <= radiusX; dx++) {
        const nx = gridX + dx
        const ny = gridY + dy
        if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
          const normX = dx / radiusX
          const normY = dy / radiusY
          const dist = Math.sqrt(normX * normX + normY * normY)
          if (dist <= 1) {
            const falloff = Math.cos(dist * Math.PI * 0.5)
            buffer[ny * GRID_SIZE + nx] += adjustedStrength * falloff
          }
        }
      }
    }
  }, [])

  const updateWaves = useCallback(() => {
    let currentDamping = DAMPING
    let currentTension = TENSION

    if (phaseRef.current === "DROP") {
      currentDamping = 0.85
      currentTension = 0.05
    } else if (phaseRef.current === "ERUPTION") {
      currentDamping = 0.992
      currentTension = 0.01
    }

    const current = waveBuffer1.current
    const velocity = velocityBuffer.current

    if (phaseRef.current === "SINGULARITY") {
      for (let i = 0; i < current.length; i++) {
        current[i] *= 0.8
        velocity[i] = 0
      }
      return
    }

    for (let y = 1; y < GRID_SIZE - 1; y++) {
      for (let x = 1; x < GRID_SIZE - 1; x++) {
        const idx = y * GRID_SIZE + x
        const left = current[idx - 1]
        const right = current[idx + 1]
        const up = current[idx - GRID_SIZE]
        const down = current[idx + GRID_SIZE]
        const avg = (left + right + up + down) * 0.25
        velocity[idx] += (avg - current[idx]) * currentTension
        velocity[idx] *= currentDamping
      }
    }

    for (let i = 0; i < current.length; i++) {
      current[i] += velocity[i]
    }
  }, [])

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d", { alpha: false })
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height
    const horizonY = height * 0.42
    const waterHeight = height - horizonY

    updateWaves()

    // Phase transition triggers (exactly once per phase change)
    if (prevPhaseRef.current !== phaseRef.current) {
      if (phaseRef.current === "DROP") {
        eruptionSecondPulseAtRef.current = null
        eruptionSecondPulseFiredRef.current = false
        addRipple(Math.floor(GRID_SIZE / 2), GRID_SIZE - 2, -150)
      } else if (phaseRef.current === "ERUPTION") {
        const mag = Math.max(1, Math.min(5, magnitudeRef.current))
        const eruptionStrength = 220 + mag * 180
        addRipple(Math.floor(GRID_SIZE / 2), GRID_SIZE - 2, eruptionStrength)
        eruptionSecondPulseFiredRef.current = false
        eruptionSecondPulseAtRef.current = performance.now() + 380
      } else {
        eruptionSecondPulseAtRef.current = null
        eruptionSecondPulseFiredRef.current = false
      }
      prevPhaseRef.current = phaseRef.current
    }

    if (
      phaseRef.current === "ERUPTION" &&
      !eruptionSecondPulseFiredRef.current &&
      eruptionSecondPulseAtRef.current !== null &&
      performance.now() >= eruptionSecondPulseAtRef.current
    ) {
      const mag = Math.max(1, Math.min(5, magnitudeRef.current))
      addRipple(Math.floor(GRID_SIZE / 2), GRID_SIZE - 2, 120 + mag * 70)
      eruptionSecondPulseFiredRef.current = true
    }

    // ─── Cursor gravity well ─────────────────────────────────────────────────
    // Each frame the cursor is in the lower field, inject a gentle continuous
    // negative displacement at its grid position.  The physics then naturally
    // grows a dent and radiates waves outward as the cursor moves.
    const cur = cursorPosRef.current
    if (cur.active && (phaseRef.current === "IDLE" || phaseRef.current === "ELEVATED")) {
      const cgx = Math.round((cur.x / width) * (GRID_SIZE - 1))
      const cgy = screenToGridY(cur.y, horizonY, height)
      const pressBuf = waveBuffer1.current

      // Scanline displacement scale = 0.3 + t*0.7 where t = n^0.4.
      // To keep perceived valley depth consistent across Y, inject pressure
      // inversely proportional to that scale factor (0.3 at horizon / scaleAtCursor).
      // This gives a 1:1 visual depth everywhere without flattening the effect.
      const n = Math.max(0, Math.min(1, (cur.y - horizonY) / waterHeight))
      const scaleAtCursor = 0.3 + Math.pow(n, 0.4) * 0.7
      const pressureScale = 0.3 / scaleAtCursor  // ~1.0 at horizon → ~0.3 at bottom
      const R = 8

      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const nx = cgx + dx
          const ny = cgy + dy
          if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
            const d = Math.sqrt(dx * dx + dy * dy) / R
            if (d <= 1) {
              pressBuf[ny * GRID_SIZE + nx] -= 0.12 * pressureScale * Math.cos(d * Math.PI * 0.5)
            }
          }
        }
      }
    }

    // ─── Draw ─────────────────────────────────────────────────────────────────

    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 0, width, height)

    // Stars
    if (starsRef.current.length === 0) {
      for (let i = 0; i < 150; i++) {
        starsRef.current.push({
          x: Math.random(),
          y: Math.random() * 0.42,
          s: Math.random() * 1.5 + 0.2,
          a: Math.random() * 0.2 + 0.02,
          vx: (Math.random() - 0.5) * 0.0003,
          vy: (Math.random() - 0.5) * 0.0001,
          l: Math.random() * 20 + 10,
        })
      }
    }

    ctx.strokeStyle = "#ffffff"
    ctx.lineCap = "round"
    ctx.beginPath()
    starsRef.current.forEach((star) => {
      star.x += star.vx
      star.y += star.vy
      if (star.x < 0) star.x += 1
      if (star.x > 1) star.x -= 1
      if (star.y < 0) star.y += 0.42
      if (star.y > 0.42) star.y -= 0.42
      const headX = star.x * width
      const headY = star.y * height
      if (headY < horizonY) {
        ctx.moveTo(headX - star.vx * width * star.l, headY - star.vy * height * star.l)
        ctx.lineTo(headX, headY)
      }
    })
    ctx.globalAlpha = 0.05
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = "#ffffff"
    starsRef.current.forEach((star) => {
      const headX = star.x * width
      const headY = star.y * height
      if (headY < horizonY) {
        ctx.globalAlpha = star.a * 0.4
        ctx.fillRect(headX - star.s * 2.5, headY - star.s * 2.5, star.s * 5, star.s * 5)
        ctx.globalAlpha = star.a
        ctx.fillRect(headX - star.s, headY - star.s, star.s * 2, star.s * 2)
      }
    })
    ctx.globalAlpha = 1.0

    // Horizon glow
    let glowOpacityMultiplier = 1
    let coreLineThickness = 5
    let topGlowOpacity = 0.6

    if (phaseRef.current === "DROP") {
      glowOpacityMultiplier = 1.5
      topGlowOpacity = 0.8
    } else if (phaseRef.current === "SINGULARITY") {
      const breathe = Math.sin(Date.now() / 2800) * 0.5 + 0.5
      glowOpacityMultiplier = 1.4 + breathe * 1.2
      coreLineThickness = Math.floor(5 + breathe * 3)
      topGlowOpacity = 0.65 + breathe * 0.22
    } else if (phaseRef.current === "ERUPTION") {
      glowOpacityMultiplier = 2
      coreLineThickness = 6
      topGlowOpacity = 0.9
    }

    const upperGlowHeight = height * 0.3
    const upperGlow = ctx.createLinearGradient(0, horizonY - upperGlowHeight, 0, horizonY)
    upperGlow.addColorStop(0, "rgba(255, 255, 255, 0)")
    upperGlow.addColorStop(0.5, "rgba(255, 255, 255, 0)")
    upperGlow.addColorStop(0.75, "rgba(255, 255, 255, 0.02)")
    upperGlow.addColorStop(0.9, "rgba(255, 255, 255, 0.08)")
    upperGlow.addColorStop(0.98, `rgba(255, 255, 255, ${Math.min(1, 0.3 * (glowOpacityMultiplier * 0.5 + 0.5))})`)
    upperGlow.addColorStop(1, `rgba(255, 255, 255, ${topGlowOpacity})`)
    ctx.fillStyle = upperGlow
    ctx.fillRect(0, horizonY - upperGlowHeight, width, upperGlowHeight)

    ctx.globalCompositeOperation = "lighter"
    const horizonGlow = ctx.createLinearGradient(0, horizonY - 45, 0, horizonY + 55)
    horizonGlow.addColorStop(0, "rgba(255, 255, 255, 0)")
    horizonGlow.addColorStop(0.25, `rgba(255, 255, 255, ${Math.min(1, 0.05 * glowOpacityMultiplier)})`)
    horizonGlow.addColorStop(0.4, `rgba(255, 255, 255, ${Math.min(1, 0.4 * glowOpacityMultiplier)})`)
    horizonGlow.addColorStop(0.45, `rgba(255, 255, 255, ${Math.min(1, glowOpacityMultiplier)})`)
    horizonGlow.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(1, 0.4 * glowOpacityMultiplier)})`)
    horizonGlow.addColorStop(0.75, `rgba(255, 255, 255, ${Math.min(1, 0.05 * glowOpacityMultiplier)})`)
    horizonGlow.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.fillStyle = horizonGlow
    ctx.fillRect(0, horizonY - 45, width, 100)

    ctx.fillStyle = "rgba(255, 255, 255, 1)"
    ctx.fillRect(0, Math.floor(horizonY - 2), width, coreLineThickness)
    ctx.globalCompositeOperation = "source-over"

    // ─── Cursor depth glow ────────────────────────────────────────────────────
    // Smooth radial gradient — no pixel artefacts. Strength lerps to 0 on leave
    // so the pool fades out rather than vanishing instantly.
    {
      const cur = cursorPosRef.current
      const targetStrength = cur.active ? 1 : 0
      cursorStrengthRef.current += (targetStrength - cursorStrengthRef.current) * 0.05
      const s = cursorStrengthRef.current

      if (s > 0.01 && cur.x >= 0 && (phaseRef.current === "IDLE" || phaseRef.current === "ELEVATED")) {
        const glowR = width * 0.26
        const depthGlow = ctx.createRadialGradient(cur.x, cur.y, 0, cur.x, cur.y, glowR)
        depthGlow.addColorStop(0,   `rgba(190, 215, 255, ${(0.055 * s).toFixed(4)})`)
        depthGlow.addColorStop(0.4, `rgba(190, 215, 255, ${(0.022 * s).toFixed(4)})`)
        depthGlow.addColorStop(1,   "rgba(0, 0, 0, 0)")
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        ctx.fillStyle = depthGlow
        ctx.fillRect(0, horizonY, width, waterHeight)
        ctx.restore()
      }
    }

    // ─── Cursor-illuminated scanlines ─────────────────────────────────────────
    // Lines are invisible at rest. The cursor acts as a radial light source:
    // within its radius, lines emerge from the dark with full wave distortion.
    // During eruption, wave amplitude also illuminates them independently.
    {
      const curX = cursorPosRef.current.x
      const curY = cursorPosRef.current.y
      const curStrength = cursorStrengthRef.current  // 0-1, already lerped above

      // Light pool radius (in canvas DPR pixels)
      const LIGHT_R = width * 0.28
      // Max line alpha at center of light
      const MAX_ALPHA = 0.13
      const numLines = 80
      const lBuf = waveBuffer1.current
      const lMag = Math.max(1, Math.min(5, magnitudeRef.current))
      const lEruptBoost = phaseRef.current === "ERUPTION" ? 0.75 + lMag * 0.14 : 1

      ctx.globalCompositeOperation = "lighter"

      for (let i = 0; i < numLines; i++) {
        const t = i / numLines
        const perspT = Math.pow(t, 2.5)
        const screenY = horizonY + perspT * waterHeight
        const gridY = Math.floor((1 - Math.pow(t, 0.5)) * (GRID_SIZE - 1))

        // Cursor illumination: Gaussian falloff in Y, faded by cursorStrength
        let cursorAlpha = 0
        if (curStrength > 0.01 && curX >= 0) {
          const dy = screenY - curY
          const yFactor = Math.exp(-(dy * dy) / (LIGHT_R * LIGHT_R * 0.5))
          cursorAlpha = yFactor > 0.02 ? MAX_ALPHA * yFactor * curStrength : 0
        }

        // Wave amplitude illumination during eruption: line flashes as wave front passes
        let waveAlpha = 0
        if (phaseRef.current === "ERUPTION") {
          let rowPeak = 0
          const step = Math.max(1, Math.floor(GRID_SIZE / 12))
          for (let gx = 0; gx < GRID_SIZE; gx += step) {
            rowPeak = Math.max(rowPeak, Math.abs(lBuf[gridY * GRID_SIZE + gx]))
          }
          waveAlpha = Math.min(0.07, rowPeak * 0.013 * lEruptBoost)
        }

        if (cursorAlpha < 0.004 && waveAlpha < 0.004) continue

        // Wave-distorted line geometry (same as the original scanlines)
        const segments = 60
        const segW = width / segments
        ctx.beginPath()
        for (let s = 0; s <= segments; s++) {
          const sx = s * segW
          const gx = Math.min(GRID_SIZE - 1, Math.floor((s / segments) * (GRID_SIZE - 1)))
          const wh = (gridY >= 0 && gridY < GRID_SIZE) ? lBuf[gridY * GRID_SIZE + gx] : 0
          const scale = 0.3 + t * 0.7
          const finalY = Math.min(height - 2, screenY + wh * scale * 4 * lEruptBoost)
          if (s === 0) ctx.moveTo(sx, finalY)
          else ctx.lineTo(sx, finalY)
        }

        const distance = 1 - perspT
        const thickness = Math.max(0.5, (1 - distance) * 3 + 0.5)
        ctx.lineWidth = thickness

        if (cursorAlpha > 0.004 && curStrength > 0.01 && curX >= 0) {
          // Horizontal gradient peaked at cursor X — creates the circular light pool feel
          const grad = ctx.createLinearGradient(0, screenY, width, screenY)
          const peakA = Math.min(0.15, cursorAlpha + waveAlpha)
          const lEdge = Math.max(0, (curX - LIGHT_R) / width)
          const cPos  = Math.max(0, Math.min(1, curX / width))
          const rEdge = Math.min(1, (curX + LIGHT_R) / width)
          grad.addColorStop(0, "rgba(255,255,255,0)")
          if (lEdge > 0.001) grad.addColorStop(lEdge, "rgba(255,255,255,0)")
          grad.addColorStop(cPos, `rgba(255,255,255,${peakA.toFixed(3)})`)
          if (rEdge < 0.999) grad.addColorStop(rEdge, "rgba(255,255,255,0)")
          grad.addColorStop(1, "rgba(255,255,255,0)")
          ctx.strokeStyle = grad
        } else {
          ctx.strokeStyle = `rgba(255,255,255,${waveAlpha.toFixed(3)})`
        }

        ctx.stroke()
      }

      ctx.globalCompositeOperation = "source-over"
    }

    // Reflection glow just below horizon
    const reflectionHeight = height * 0.12
    const reflectionGradient = ctx.createLinearGradient(0, horizonY, 0, horizonY + reflectionHeight)
    reflectionGradient.addColorStop(0, "rgba(255, 255, 255, 0.15)")
    reflectionGradient.addColorStop(0.05, "rgba(255, 255, 255, 0.06)")
    reflectionGradient.addColorStop(0.2, "rgba(255, 255, 255, 0.015)")
    reflectionGradient.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.globalCompositeOperation = "lighter"
    ctx.fillStyle = reflectionGradient
    ctx.fillRect(0, horizonY + 3, width, reflectionHeight)
    ctx.globalCompositeOperation = "source-over"

    animationRef.current = requestAnimationFrame(render)
  }, [updateWaves, screenToGridY, addRipple])


  // Pointer handlers
  const handlePointerMove = useCallback((e: PointerEvent) => {
    if (phaseRef.current !== "IDLE" && phaseRef.current !== "ELEVATED") return

    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const x = (e.clientX - rect.left) * dpr
    const y = (e.clientY - rect.top) * dpr

    const horizonY = canvas.height * 0.42

    // Track cursor for gravity well injection
    cursorPosRef.current = { x, y, active: y > horizonY }

    if (y > horizonY - 15) {
      const gridX = Math.floor((x / canvas.width) * (GRID_SIZE - 1))
      const gridY = screenToGridY(y, horizonY, canvas.height)

      const dx = x - lastMousePos.current.x
      const dy = y - lastMousePos.current.y
      const speed = Math.sqrt(dx * dx + dy * dy)

      if (lastMousePos.current.x >= 0 && speed > 1) {
        const strength = Math.min(speed * 0.18, 8) * (isMouseDown.current ? 1.6 : 1)
        addRipple(gridX, gridY, strength)
      }

      lastMousePos.current = { x, y }
    }
  }, [screenToGridY, addRipple])

  const handlePointerDown = useCallback((e: PointerEvent) => {
    isMouseDown.current = true

    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const x = (e.clientX - rect.left) * dpr
    const y = (e.clientY - rect.top) * dpr

    const horizonY = canvas.height * 0.42

    cursorPosRef.current = { x, y, active: y > horizonY }

    if (y > horizonY - 15) {
      const gridX = Math.floor((x / canvas.width) * (GRID_SIZE - 1))
      const gridY = screenToGridY(y, horizonY, canvas.height)
      addRipple(gridX, gridY, 14)
      lastMousePos.current = { x, y }
    }
  }, [screenToGridY, addRipple])

  const handlePointerUp = useCallback(() => {
    isMouseDown.current = false
  }, [])

  const handlePointerLeave = useCallback(() => {
    lastMousePos.current = { x: -1, y: -1 }
    isMouseDown.current = false
    // Preserve x/y so the fade-out stays anchored at the last cursor position.
    // The render loop sees active:false and lerps cursorStrengthRef toward 0.
    cursorPosRef.current = { ...cursorPosRef.current, active: false }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
    }

    handleResize()
    window.addEventListener("resize", handleResize)
    animationRef.current = requestAnimationFrame(render)

    canvas.addEventListener("pointermove", handlePointerMove)
    canvas.addEventListener("pointerdown", handlePointerDown)
    canvas.addEventListener("pointerup", handlePointerUp)
    canvas.addEventListener("pointerleave", handlePointerLeave)

    return () => {
      window.removeEventListener("resize", handleResize)
      canvas.removeEventListener("pointermove", handlePointerMove)
      canvas.removeEventListener("pointerdown", handlePointerDown)
      canvas.removeEventListener("pointerup", handlePointerUp)
      canvas.removeEventListener("pointerleave", handlePointerLeave)
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
    }
  }, [render, handlePointerMove, handlePointerDown, handlePointerUp, handlePointerLeave])

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <canvas ref={canvasRef} className="absolute inset-0 touch-none" />
    </div>
  )
}
