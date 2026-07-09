"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Search, Sparkles, Power, ArrowRight } from "lucide-react"
import { useOS, ACCENTS } from "@/lib/os/store"
import { APPS } from "@/lib/os/registry"
import { cn } from "@/lib/utils"
import { TASKBAR_HEIGHT } from "@/lib/os/constants"

export function StartMenu() {
  const open = useOS((s) => s.startMenuOpen)
  const setOpen = useOS((s) => s.setStartMenuOpen)
  const openApp = useOS((s) => s.openApp)
  const accent = useOS((s) => s.accent)
  const setBooted = useOS((s) => s.setBooted)
  const notify = useOS((s) => s.notify)
  const [query, setQuery] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  const accentColors = ACCENTS[accent]

  React.useEffect(() => {
    if (open) {
      setQuery("")
      setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [open])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    if (open) window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, setOpen])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return APPS
    return APPS.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q) ||
        a.category?.includes(q),
    )
  }, [query])

  const grouped = React.useMemo(() => {
    const g: Record<string, typeof APPS> = {}
    for (const a of filtered) {
      const k = a.category ?? "system"
      ;(g[k] ||= []).push(a)
    }
    return g
  }, [filtered])

  const categoryLabel: Record<string, string> = {
    ai: "AI",
    developer: "Developer",
    productivity: "Productivity",
    system: "System",
  }

  const askAI = () => {
    const q = query.trim()
    if (!q) return
    const ai = APPS.find((a) => a.id === "ai-assistant")!
    openApp(ai, { initialPrompt: q })
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[90]"
            onPointerDown={() => setOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onPointerDown={(e) => e.stopPropagation()}
            className="glass-strong absolute bottom-16 left-1/2 z-[95] flex max-h-[70vh] w-[min(560px,92vw)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-white/15 shadow-2xl"
          >
            {/* Search */}
            <div className="flex items-center gap-2 border-b border-border/60 p-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      if (filtered.length === 1) {
                        openApp(filtered[0])
                        setOpen(false)
                      } else if (query.trim()) {
                        askAI()
                      }
                    }
                  }}
                  placeholder="Search apps or ask Aether…"
                  className="h-10 w-full rounded-xl border border-border/60 bg-background/50 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-foreground/20"
                />
              </div>
            </div>

            {/* AI suggestion */}
            <AnimatePresence>
              {query.trim() && (
                <motion.button
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  onClick={askAI}
                  className="flex items-center gap-3 overflow-hidden border-b border-border/60 px-4 text-left transition-colors hover:bg-foreground/5"
                >
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-lg"
                    style={{
                      background: `linear-gradient(135deg, ${accentColors.from}, ${accentColors.to})`,
                    }}
                  >
                    <Sparkles className="size-4 text-white" />
                  </span>
                  <div className="min-w-0 flex-1 py-2.5">
                    <div className="text-[13px] font-medium">
                      Ask Aether: <span className="text-muted-foreground">"{query.trim()}"</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Get an instant answer from your AI copilot
                    </div>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </motion.button>
              )}
            </AnimatePresence>

            {/* Apps */}
            <div className="os-scroll flex-1 overflow-y-auto p-3">
              {Object.entries(grouped).map(([cat, apps]) => (
                <div key={cat} className="mb-3 last:mb-0">
                  <div className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {categoryLabel[cat] ?? cat}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {apps.map((app) => {
                      const Icon = app.icon
                      return (
                        <button
                          key={app.id}
                          onClick={() => {
                            openApp(app)
                            setOpen(false)
                          }}
                          className="group flex flex-col items-center gap-1.5 rounded-xl p-2.5 text-center transition-colors hover:bg-foreground/5"
                        >
                          <span
                            className="grid size-11 place-items-center rounded-xl border border-white/10 transition-transform group-hover:scale-105"
                            style={{
                              background: `linear-gradient(135deg, ${accentColors.from}33, ${accentColors.to}22)`,
                            }}
                          >
                            <Icon
                              className="size-5"
                              style={{ color: accentColors.text }}
                            />
                          </span>
                          <span className="line-clamp-1 text-[11px] font-medium">
                            {app.title}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
              {filtered.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No apps found. Try asking Aether instead.
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-border/60 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="grid size-7 place-items-center rounded-full text-[11px] font-semibold text-white"
                  style={{
                    background: `linear-gradient(135deg, ${accentColors.from}, ${accentColors.to})`,
                  }}
                >
                  A
                </span>
                <div className="text-[12px]">
                  <div className="font-medium leading-tight">Guest User</div>
                  <div className="text-[10px] text-muted-foreground leading-tight">
                    aether.local
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setBooted(false)
                  notify({
                    title: "Signing out",
                    body: "Returning to lock screen…",
                  })
                }}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                title="Lock / Restart"
              >
                <Power className="size-4" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
