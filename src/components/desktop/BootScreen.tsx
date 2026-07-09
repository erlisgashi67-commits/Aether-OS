"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useOS } from "@/lib/os/store"

export function BootScreen() {
  const booted = useOS((s) => s.booted)
  const setBooted = useOS((s) => s.setBooted)
  const [progress, setProgress] = React.useState(0)
  const [stage, setStage] = React.useState(0)

  const stages = [
    "Initializing kernel",
    "Mounting virtual file system",
    "Loading window manager",
    "Calibrating AI core",
    "Preparing desktop",
  ]

  React.useEffect(() => {
    if (booted) return
    const start = Date.now()
    const duration = 2600
    let raf = 0
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration)
      setProgress(t)
      setStage(Math.min(stages.length - 1, Math.floor(t * stages.length)))
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        setTimeout(() => setBooted(true), 380)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [booted, setBooted, stages.length])

  return (
    <AnimatePresence>
      {!booted && (
        <motion.div
          exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#070912]"
        >
          {/* Animated grid */}
          <div className="boot-grid absolute inset-0 opacity-40" />
          {/* Glow */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(600px 400px at 50% 45%, rgba(139,92,246,0.25), transparent 70%)",
            }}
          />

          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="relative flex flex-col items-center"
          >
            {/* Logo mark */}
            <div className="relative mb-7 grid size-24 place-items-center">
              <motion.div
                className="absolute inset-0 rounded-3xl"
                style={{
                  background:
                    "conic-gradient(from 0deg, #8b5cf6, #ec4899, #06b6d4, #8b5cf6)",
                  filter: "blur(14px)",
                  opacity: 0.7,
                }}
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
              />
              <div className="relative grid size-20 place-items-center rounded-3xl border border-white/15 bg-[#0c1020]/80 shadow-2xl backdrop-blur">
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                  <motion.path
                    d="M20 4 L34 12 L34 28 L20 36 L6 28 L6 12 Z"
                    stroke="url(#g)"
                    strokeWidth="1.6"
                    fill="rgba(139,92,246,0.08)"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 1.1, ease: "easeInOut" }}
                  />
                  <motion.circle
                    cx="20"
                    cy="20"
                    r="4.5"
                    fill="url(#g)"
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.2, 1] }}
                    transition={{ duration: 0.8, delay: 0.7 }}
                  />
                  <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="40" y2="40">
                      <stop stopColor="#a78bfa" />
                      <stop offset="0.5" stopColor="#ec4899" />
                      <stop offset="1" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-center text-3xl font-semibold tracking-tight text-white"
            >
              Aether<span className="text-violet-400"> OS</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45 }}
              className="mt-1.5 text-center text-[13px] text-white/55"
            >
              The AI-native browser desktop
            </motion.p>

            {/* Progress */}
            <div className="mt-9 w-64">
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-[width] duration-100"
                  style={{
                    width: `${progress * 100}%`,
                    background:
                      "linear-gradient(90deg,#8b5cf6,#ec4899,#22d3ee)",
                  }}
                />
              </div>
              <div className="mt-3 flex items-center justify-center gap-2 text-[12px] text-white/50">
                <span className="size-1.5 animate-pulse rounded-full bg-violet-400" />
                {stages[stage]}
              </div>
            </div>
          </motion.div>

          <div className="absolute bottom-6 text-[11px] text-white/30">
            Powered by Z.ai · v1.0
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
