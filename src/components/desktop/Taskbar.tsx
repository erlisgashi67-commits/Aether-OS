"use client"

import * as React from "react"
import {
  Wifi,
  Volume2,
  Bell,
  Sun,
  Moon,
  Search,
} from "lucide-react"
import { useOS, ACCENTS } from "@/lib/os/store"
import { APPS } from "@/lib/os/registry"
import { cn } from "@/lib/utils"
import { TASKBAR_HEIGHT } from "@/lib/os/constants"

export function Taskbar() {
  const windows = useOS((s) => s.windows)
  const activeId = useOS((s) => s.activeWindowId)
  const openApp = useOS((s) => s.openApp)
  const restoreOrFocus = useOS((s) => s.restoreOrFocus)
  const toggleStartMenu = useOS((s) => s.toggleStartMenu)
  const startOpen = useOS((s) => s.startMenuOpen)
  const theme = useOS((s) => s.theme)
  const toggleTheme = useOS((s) => s.toggleTheme)
  const accent = useOS((s) => s.accent)
  const notifCenterOpen = useOS((s) => s.notifCenterOpen)
  const setNotifCenterOpen = useOS((s) => s.setNotifCenterOpen)
  const notifications = useOS((s) => s.notifications)

  const accentColors = ACCENTS[accent]

  // pinned apps + any running that aren't pinned
  const pinned = APPS.filter((a) => a.pinnedToTaskbar)
  const runningIds = new Set(windows.map((w) => w.appId))
  const extra = APPS.filter(
    (a) => !a.pinnedToTaskbar && runningIds.has(a.id),
  )
  const taskbarApps = [...pinned, ...extra]

  // Render a stable placeholder until mounted to avoid SSR hydration mismatch
  // (server and client clocks differ).
  const [now, setNow] = React.useState<Date | null>(null)
  React.useEffect(() => {
    setNow(new Date())
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div
      className="absolute bottom-0 left-0 right-0 z-[100] px-2"
      style={{ height: TASKBAR_HEIGHT }}
    >
      <div className="glass-bar relative flex h-11 items-center gap-1 rounded-2xl border border-white/10 px-2 shadow-2xl">
        {/* Start button */}
        <button
          onClick={toggleStartMenu}
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl transition-all",
            startOpen
              ? "bg-white/15 ring-1 ring-white/20"
              : "hover:bg-white/10",
          )}
          title="Start"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2 L21 7 L21 17 L12 22 L3 17 L3 7 Z"
              stroke="url(#tb-g)"
              strokeWidth="1.5"
              fill="rgba(139,92,246,0.12)"
            />
            <circle cx="12" cy="12" r="2.6" fill="url(#tb-g)" />
            <defs>
              <linearGradient id="tb-g" x1="0" y1="0" x2="24" y2="24">
                <stop stopColor="#a78bfa" />
                <stop offset="0.5" stopColor="#ec4899" />
                <stop offset="1" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
          </svg>
        </button>

        <div className="mx-1 h-6 w-px bg-white/10" />

        {/* App buttons */}
        <div className="flex flex-1 items-center gap-1 overflow-x-auto os-scroll">
          {taskbarApps.map((app) => {
            const Icon = app.icon
            const appWindows = windows.filter((w) => w.appId === app.id)
            const running = appWindows.length > 0
            const isActive = appWindows.some((w) => w.id === activeId && !w.minimized)
            return (
              <button
                key={app.id}
                onClick={() => {
                  if (running) restoreOrFocus(appWindows[0].id)
                  else openApp(app)
                }}
                className={cn(
                  "group relative grid size-9 shrink-0 place-items-center rounded-xl transition-all",
                  isActive
                    ? "bg-white/15 ring-1 ring-white/20"
                    : "hover:bg-white/10",
                )}
                title={app.title}
              >
                <Icon className="size-[18px]" style={{ color: accentColors.text }} />
                {running && (
                  <span
                    className="absolute -bottom-0.5 left-1/2 h-1 -translate-x-1/2 rounded-full transition-all"
                    style={{
                      width: isActive ? 16 : 6,
                      background: accentColors.text,
                      opacity: isActive ? 1 : 0.7,
                    }}
                  />
                )}
              </button>
            )
          })}
        </div>

        {/* System tray */}
        <div className="ml-1 flex items-center gap-0.5">
          <button
            onClick={() => useOS.getState().setStartMenuOpen(false)}
            className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-white/10 md:flex"
            title="Search"
          >
            <Search className="size-3.5" />
          </button>
          <TrayIcon title="Network">
            <Wifi className="size-4" />
          </TrayIcon>
          <TrayIcon title="Volume">
            <Volume2 className="size-4" />
          </TrayIcon>
          <button
            onClick={toggleTheme}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
            title="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </button>

          <div className="mx-1 h-6 w-px bg-white/10" />

          {/* Clock */}
          <div className="flex flex-col items-end px-1.5 text-[11px] leading-tight text-foreground/80">
            <span className="tabular-nums">
              {now
                ? now.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "--:--"}
            </span>
            <span className="tabular-nums text-[10px] text-muted-foreground">
              {now
                ? now.toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                  })
                : ""}
            </span>
          </div>

          <button
            onClick={() => setNotifCenterOpen(!notifCenterOpen)}
            className={cn(
              "relative grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground",
              notifCenterOpen && "bg-white/15 ring-1 ring-white/20",
            )}
            title="Notifications"
          >
            <Bell className="size-4" />
            {notifications.length > 0 && (
              <span
                className="absolute right-1 top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full px-0.5 text-[8px] font-bold text-white"
                style={{ background: accentColors.from }}
              >
                {notifications.length}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

function TrayIcon({
  children,
  title,
}: {
  children: React.ReactNode
  title: string
}) {
  return (
    <button
      className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
      title={title}
    >
      {children}
    </button>
  )
}
