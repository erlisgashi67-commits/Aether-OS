"use client"

import { AnimatePresence } from "framer-motion"
import { useOS } from "@/lib/os/store"
import { OSWindow } from "./Window"

export function WindowManager() {
  const windows = useOS((s) => s.windows)
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      <div className="pointer-events-auto absolute inset-0">
        <AnimatePresence>
          {windows.map((w) => (
            <OSWindow key={w.id} win={w} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
