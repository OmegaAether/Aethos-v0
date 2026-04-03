"use client"

import { motion } from "framer-motion"
import { RippleBackground } from "./ripple-background"
import { GlassInput } from "./glass-input"
import { useElevation } from "../lib/use-elevation"

export function HeroSection() {
  const { isElevating } = useElevation()
  return (
    <section className="relative min-h-screen w-full overflow-hidden flex flex-col">
      <RippleBackground />

      {/* Version Number */}
      <div className="absolute top-6 right-8 text-white/20 text-xs font-mono tracking-widest pointer-events-none z-20 select-none">
        v0.1
      </div>

      {/* Content positioned at horizon level */}
      <div className="relative z-10 flex flex-col items-center pointer-events-none" style={{ marginTop: '32vh' }}>
        {/* Title and Tagline Wrapper - Dims during elevation event */}
        <motion.div
           animate={{ opacity: isElevating ? 0.2 : 1, filter: isElevating ? "blur(4px)" : "blur(0px)" }}
           transition={{ duration: 1.5, ease: "easeInOut" }}
           className="flex flex-col items-center pointer-events-none"
        >
          {/* Main Title with Glow Effect */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative mb-2"
          >
            {/* Glow layer */}
            <h1
              className="absolute inset-0 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extralight tracking-[0.35em] text-white/40 select-none pointer-events-none"
              style={{
                filter: "blur(25px)",
              }}
              aria-hidden="true"
            >
              AETHOS
            </h1>

            {/* Main text */}
            <h1
              className="relative text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extralight tracking-[0.35em] text-white"
              style={{
                textShadow: "0 0 80px rgba(255,255,255,0.5), 0 0 150px rgba(255,255,255,0.2)",
              }}
            >
              AETHOS
            </h1>
          </motion.div>

          {/* Underline */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 1, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="w-64 sm:w-80 md:w-96 h-px bg-gradient-to-r from-transparent via-white to-transparent mb-6"
          />

          {/* Tagline */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="text-sm sm:text-base md:text-lg text-white/70 font-light tracking-[0.25em] mb-20 uppercase"
          >
            {"Embody, Don't Study"}
          </motion.p>
        </motion.div>

        {/* Glass Input - positioned lower */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 pointer-events-auto"
        >
          <GlassInput />
        </motion.div>
      </div>
    </section>
  )
}
