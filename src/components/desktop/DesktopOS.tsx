"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { useOS } from "@/lib/os/store"
import { APPS } from "@/lib/os/registry"
import { BootScreen } from "./BootScreen"
import { Desktop } from "./Desktop"
import { WindowManager } from "./WindowManager"
import { Taskbar } from "./Taskbar"
import { StartMenu } from "./StartMenu"
import { NotificationCenter } from "./NotificationCenter"
import { toast } from "sonner"

const PREF_KEY = "aether-os-prefs-v1"

export function DesktopOS() {
  const { setTheme: setNextTheme } = useTheme()
  const theme = useOS((s) => s.theme)
  const setTheme = useOS((s) => s.setTheme)
  const wallpaper = useOS((s) => s.wallpaper)
  const accent = useOS((s) => s.accent)
  const setWallpaper = useOS((s) => s.setWallpaper)
  const setAccent = useOS((s) => s.setAccent)
  const booted = useOS((s) => s.booted)
  const openApp = useOS((s) => s.openApp)

  const aiApp = React.useMemo(() => APPS.find((a) => a.id === "ai-assistant"), [])
  const termApp = React.useMemo(() => APPS.find((a) => a.id === "terminal"), [])

  // Load persisted prefs once on mount (ref-guarded: next-themes' setTheme is
  // not referentially stable, so a bare effect would re-run and clobber changes).
  const didLoadPrefs = React.useRef(false)
  React.useEffect(() => {
    if (didLoadPrefs.current) return
    didLoadPrefs.current = true
    try {
      const raw = localStorage.getItem(PREF_KEY)
      if (raw) {
        const p = JSON.parse(raw)
        if (p.theme) {
          setTheme(p.theme)
          setNextTheme(p.theme)
        }
        if (p.wallpaper) setWallpaper(p.wallpaper)
        if (p.accent) setAccent(p.accent)
      }
    } catch {
      /* ignore */
    }
  }, [setTheme, setNextTheme, setWallpaper, setAccent])

  // Persist prefs when they change
  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          PREF_KEY,
          JSON.stringify({ theme, wallpaper, accent }),
        )
      } catch {
        /* ignore */
      }
    }, 200)
    return () => clearTimeout(t)
  }, [theme, wallpaper, accent])

  // Apply theme to <html> via next-themes whenever store theme changes
  React.useEffect(() => {
    setNextTheme(theme)
  }, [theme, setNextTheme])

  // Global keyboard shortcuts
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl/Cmd+K opens AI assistant
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        if (aiApp) openApp(aiApp)
      }
      // Ctrl+` opens terminal
      if ((e.ctrlKey || e.metaKey) && e.key === "`") {
        e.preventDefault()
        if (termApp) openApp(termApp)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [openApp, aiApp, termApp])

  // Welcome toast on first boot
  React.useEffect(() => {
    if (booted) {
      const t = setTimeout(() => {
        toast.success("Welcome to Aether OS", {
          description: "Press Ctrl+K to summon the AI assistant.",
        })
      }, 700)
      return () => clearTimeout(t)
    }
  }, [booted])

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-background">
      <BootScreen />
      <Desktop />
      <WindowManager />
      <StartMenu />
      <NotificationCenter />
      <Taskbar />
    </div>
  )
}
