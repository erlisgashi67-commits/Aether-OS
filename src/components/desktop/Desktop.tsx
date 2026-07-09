"use client"

import * as React from "react"
import { useOS, WALLPAPER_CSS, WALLPAPER_CSS_LIGHT, ACCENTS } from "@/lib/os/store"
import { APPS } from "@/lib/os/registry"
import { cn } from "@/lib/utils"

export function Desktop() {
  const wallpaper = useOS((s) => s.wallpaper)
  const theme = useOS((s) => s.theme)
  const accent = useOS((s) => s.accent)
  const openApp = useOS((s) => s.openApp)
  const [selected, setSelected] = React.useState<string | null>(null)

  const bg =
    theme === "light" ? WALLPAPER_CSS_LIGHT[wallpaper] : WALLPAPER_CSS[wallpaper]
  const accentColors = ACCENTS[accent]

  const desktopApps = APPS.filter((a) => a.showOnDesktop)

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: bg }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) setSelected(null)
      }}
    >
      {/* subtle vignette + grain */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(120% 80% at 50% 0%, transparent 50%, rgba(0,0,0,0.35) 100%)"
              : "radial-gradient(120% 80% at 50% 0%, transparent 60%, rgba(0,0,0,0.06) 100%)",
        }}
      />

      {/* Desktop icons */}
      <div className="absolute left-4 top-4 grid grid-flow-col grid-rows-[repeat(6,auto)] gap-2">
        {desktopApps.map((app) => {
          const Icon = app.icon
          const isSel = selected === app.id
          return (
            <button
              key={app.id}
              onPointerDown={(e) => {
                e.stopPropagation()
                setSelected(app.id)
              }}
              onDoubleClick={() => openApp(app)}
              className={cn(
                "group flex w-20 flex-col items-center gap-1.5 rounded-lg p-2 text-center transition-colors",
                isSel ? "bg-white/15 ring-1 ring-white/25" : "hover:bg-white/10",
              )}
            >
              <span
                className="grid size-12 place-items-center rounded-xl border border-white/15 shadow-lg backdrop-blur transition-transform group-hover:scale-105 group-active:scale-95"
                style={{
                  background: `linear-gradient(135deg, ${accentColors.from}33, ${accentColors.to}22)`,
                }}
              >
                <Icon
                  className="size-6"
                  style={{ color: accentColors.text }}
                />
              </span>
              <span
                className="line-clamp-2 text-[11px] font-medium leading-tight"
                style={{
                  color: theme === "dark" ? "rgba(255,255,255,0.92)" : "rgba(15,23,42,0.9)",
                  textShadow:
                    theme === "dark"
                      ? "0 1px 3px rgba(0,0,0,0.6)"
                      : "0 1px 2px rgba(255,255,255,0.5)",
                }}
              >
                {app.title}
              </span>
            </button>
          )
        })}
      </div>

      {/* Desktop widget: clock / greeting */}
      <DesktopWidget />
    </div>
  )
}

function DesktopWidget() {
  // Render a stable placeholder until mounted to avoid SSR hydration mismatch
  // (server and client clocks differ).
  const [now, setNow] = React.useState<Date | null>(null)
  React.useEffect(() => {
    setNow(new Date())
    const t = setInterval(() => setNow(new Date()), 1000 * 30)
    return () => clearInterval(t)
  }, [])
  const theme = useOS((s) => s.theme)
  const openApp = useOS((s) => s.openApp)
  const aiApp = APPS.find((a) => a.id === "ai-assistant")!

  const hour = now ? now.getHours() : 0
  const greeting =
    hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"

  return (
    <div
      className="pointer-events-none absolute bottom-6 left-6 select-none"
      style={{
        color: theme === "dark" ? "rgba(255,255,255,0.92)" : "rgba(15,23,42,0.9)",
        textShadow:
          theme === "dark" ? "0 2px 12px rgba(0,0,0,0.5)" : "0 1px 3px rgba(255,255,255,0.6)",
      }}
    >
      <div className="text-5xl font-semibold tracking-tight tabular-nums">
        {now ? now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}
      </div>
      <div className="mt-1 text-sm opacity-80">
        {now ? greeting : "Welcome"}.{" "}
        <button
          className="pointer-events-auto underline-offset-2 hover:underline"
          onClick={() => openApp(aiApp)}
        >
          Ask Aether anything →
        </button>
      </div>
    </div>
  )
}
