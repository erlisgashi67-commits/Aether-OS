"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Bell,
  Sun,
  Moon,
  Volume2,
  Trash2,
  Wifi,
  Bluetooth,
  Plane,
  X,
} from "lucide-react"
import { useOS, ACCENTS } from "@/lib/os/store"
import { cn } from "@/lib/utils"
import { TASKBAR_HEIGHT } from "@/lib/os/constants"

export function NotificationCenter() {
  const open = useOS((s) => s.notifCenterOpen)
  const setOpen = useOS((s) => s.setNotifCenterOpen)
  const notifications = useOS((s) => s.notifications)
  const dismiss = useOS((s) => s.dismissNotification)
  const clear = useOS((s) => s.clearNotifications)
  const theme = useOS((s) => s.theme)
  const toggleTheme = useOS((s) => s.toggleTheme)
  const volume = useOS((s) => s.volume)
  const setVolume = useOS((s) => s.setVolume)
  const accent = useOS((s) => s.accent)
  const accentColors = ACCENTS[accent]

  const [toggles, setToggles] = React.useState({
    wifi: true,
    bt: false,
    plane: false,
  })

  const timeAgo = (ts: number) => {
    const s = Math.floor((Date.now() - ts) / 1000)
    if (s < 60) return "just now"
    if (s < 3600) return `${Math.floor(s / 60)}m ago`
    return `${Math.floor(s / 3600)}h ago`
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[90]"
            onPointerDown={() => setOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, x: 40, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            onPointerDown={(e) => e.stopPropagation()}
            className="glass-strong absolute right-2 z-[95] flex max-h-[70vh] w-[min(380px,92vw)] flex-col overflow-hidden rounded-2xl border border-white/15 shadow-2xl"
            style={{ bottom: TASKBAR_HEIGHT + 8 }}
          >
            {/* Quick toggles */}
            <div className="border-b border-border/60 p-3">
              <div className="grid grid-cols-3 gap-2">
                <QuickToggle
                  icon={Wifi}
                  label="Wi-Fi"
                  active={toggles.wifi}
                  accent={accentColors.text}
                  onClick={() => setToggles((t) => ({ ...t, wifi: !t.wifi }))}
                />
                <QuickToggle
                  icon={Bluetooth}
                  label="Bluetooth"
                  active={toggles.bt}
                  accent={accentColors.text}
                  onClick={() => setToggles((t) => ({ ...t, bt: !t.bt }))}
                />
                <QuickToggle
                  icon={Plane}
                  label="Airplane"
                  active={toggles.plane}
                  accent={accentColors.text}
                  onClick={() => setToggles((t) => ({ ...t, plane: !t.plane }))}
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  onClick={toggleTheme}
                  className="flex items-center justify-center gap-2 rounded-xl border border-border/60 bg-background/40 py-2.5 text-xs font-medium transition-colors hover:bg-foreground/5"
                >
                  {theme === "dark" ? (
                    <Sun className="size-3.5" />
                  ) : (
                    <Moon className="size-3.5" />
                  )}
                  {theme === "dark" ? "Light" : "Dark"} mode
                </button>
                <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/40 px-3 py-2.5">
                  <Volume2 className="size-3.5 shrink-0 text-muted-foreground" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="os-range h-1 flex-1 cursor-pointer appearance-none rounded-full bg-foreground/15"
                    style={{ accentColor: accentColors.text }}
                  />
                  <span className="w-7 text-right text-[11px] tabular-nums text-muted-foreground">
                    {volume}
                  </span>
                </div>
              </div>
            </div>

            {/* Notifications */}
            <div className="flex items-center justify-between px-4 pb-1 pt-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="size-4" />
                Notifications
              </div>
              {notifications.length > 0 && (
                <button
                  onClick={clear}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Trash2 className="size-3" />
                  Clear all
                </button>
              )}
            </div>

            <div className="os-scroll flex-1 overflow-y-auto p-2">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                  <div className="grid size-12 place-items-center rounded-full bg-foreground/5">
                    <Bell className="size-5 text-muted-foreground" />
                  </div>
                  <div className="text-sm text-muted-foreground">
                    No new notifications
                  </div>
                  <div className="text-[11px] text-muted-foreground/70">
                    You're all caught up
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <AnimatePresence initial={false}>
                    {notifications.map((n) => {
                      const Icon = n.icon ?? Bell
                      return (
                        <motion.div
                          key={n.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 40 }}
                          className="group relative overflow-hidden rounded-xl border border-border/50 bg-background/50 p-3"
                        >
                          <div className="flex gap-2.5">
                            <span
                              className="grid size-8 shrink-0 place-items-center rounded-lg"
                              style={{ background: accentColors.bg }}
                            >
                              <Icon
                                className="size-4"
                                style={{ color: accentColors.text }}
                              />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="truncate text-[13px] font-medium">
                                  {n.title}
                                </div>
                                <div className="shrink-0 text-[10px] text-muted-foreground">
                                  {timeAgo(n.createdAt)}
                                </div>
                              </div>
                              <div className="mt-0.5 line-clamp-3 text-[12px] text-muted-foreground">
                                {n.body}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => dismiss(n.id)}
                            className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-foreground/10 hover:text-foreground group-hover:opacity-100"
                          >
                            <X className="size-3" />
                          </button>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

function QuickToggle({
  icon: Icon,
  label,
  active,
  accent,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  active: boolean
  accent: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-xl border py-3 transition-all",
        active
          ? "border-transparent text-white shadow-lg"
          : "border-border/60 bg-background/40 text-muted-foreground hover:bg-foreground/5",
      )}
      style={
        active
          ? { background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }
          : undefined
      }
    >
      <Icon className="size-4" />
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  )
}
