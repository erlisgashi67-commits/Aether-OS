import { create } from "zustand"
import type {
  WindowState,
  AppDefinition,
  NotificationItem,
  WallpaperId,
  AccentId,
} from "./types"

let idCounter = 0
const uid = (prefix: string) => `${prefix}-${Date.now()}-${idCounter++}`

interface OSState {
  booted: boolean
  setBooted: (v: boolean) => void

  windows: WindowState[]
  topZ: number
  activeWindowId: string | null
  openApp: (app: AppDefinition, payload?: Record<string, unknown>) => string
  closeWindow: (id: string) => void
  focusWindow: (id: string) => void
  minimizeWindow: (id: string) => void
  toggleMaximize: (id: string) => void
  setWindowBounds: (
    id: string,
    bounds: Partial<Pick<WindowState, "x" | "y" | "width" | "height">>,
  ) => void
  restoreOrFocus: (id: string) => void

  startMenuOpen: boolean
  setStartMenuOpen: (v: boolean) => void
  toggleStartMenu: () => void

  notifCenterOpen: boolean
  setNotifCenterOpen: (v: boolean) => void

  notifications: NotificationItem[]
  notify: (n: Omit<NotificationItem, "id" | "createdAt">) => void
  dismissNotification: (id: string) => void
  clearNotifications: () => void

  theme: "light" | "dark"
  setTheme: (t: "light" | "dark") => void
  toggleTheme: () => void

  wallpaper: WallpaperId
  setWallpaper: (w: WallpaperId) => void

  accent: AccentId
  setAccent: (a: AccentId) => void

  volume: number
  setVolume: (v: number) => void
}

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max)
}

export const useOS = create<OSState>((set, get) => ({
  booted: false,
  setBooted: (v) => set({ booted: v }),

  windows: [],
  topZ: 10,
  activeWindowId: null,

  openApp: (app, payload) => {
    const state = get()
    if (app.singleInstance) {
      const existing = state.windows.find((w) => w.appId === app.id)
      if (existing) {
        // If a payload is provided, merge it onto the existing window so the
        // app component receives new props and can react (e.g. open a file).
        if (payload && Object.keys(payload).length > 0) {
          set((s) => ({
            windows: s.windows.map((w) =>
              w.id === existing.id
                ? { ...w, payload: { ...(w.payload ?? {}), ...payload } }
                : w,
            ),
          }))
        }
        get().restoreOrFocus(existing.id)
        return existing.id
      }
    }

    const id = uid("win")
    const size = app.defaultSize ?? { width: 720, height: 480 }
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280
    const vh = typeof window !== "undefined" ? window.innerHeight : 800
    const width = Math.min(size.width, vw - 40)
    const height = Math.min(size.height, vh - 110)
    const count = state.windows.length
    const offset = (count % 6) * 28
    const x = clamp((vw - width) / 2 + offset - 60, 12, Math.max(12, vw - width - 12))
    const y = clamp((vh - height) / 2 + offset - 40, 12, Math.max(12, vh - height - 90))
    const nextZ = state.topZ + 1

    const win: WindowState = {
      id,
      appId: app.id,
      title: app.title,
      icon: app.icon,
      x,
      y,
      width,
      height,
      zIndex: nextZ,
      minimized: false,
      maximized: false,
      payload,
    }
    set({
      windows: [...state.windows, win],
      topZ: nextZ,
      activeWindowId: id,
      startMenuOpen: false,
    })
    return id
  },

  closeWindow: (id) =>
    set((s) => ({
      windows: s.windows.filter((w) => w.id !== id),
      activeWindowId: s.activeWindowId === id ? null : s.activeWindowId,
    })),

  focusWindow: (id) =>
    set((s) => {
      const nextZ = s.topZ + 1
      return {
        topZ: nextZ,
        activeWindowId: id,
        windows: s.windows.map((w) =>
          w.id === id ? { ...w, zIndex: nextZ, minimized: false } : w,
        ),
      }
    }),

  minimizeWindow: (id) =>
    set((s) => ({
      windows: s.windows.map((w) =>
        w.id === id ? { ...w, minimized: true } : w,
      ),
      activeWindowId: s.activeWindowId === id ? null : s.activeWindowId,
    })),

  toggleMaximize: (id) =>
    set((s) => ({
      windows: s.windows.map((w) => {
        if (w.id !== id) return w
        if (w.maximized) {
          const pb = w.prevBounds ?? {
            x: w.x,
            y: w.y,
            width: w.width,
            height: w.height,
          }
          return { ...w, maximized: false, ...pb }
        }
        return {
          ...w,
          maximized: true,
          prevBounds: { x: w.x, y: w.y, width: w.width, height: w.height },
        }
      }),
    })),

  setWindowBounds: (id, bounds) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, ...bounds } : w)),
    })),

  restoreOrFocus: (id) => {
    const w = get().windows.find((x) => x.id === id)
    if (!w) return
    if (w.minimized) {
      get().focusWindow(id)
    } else if (get().activeWindowId === id) {
      get().minimizeWindow(id)
    } else {
      get().focusWindow(id)
    }
  },

  startMenuOpen: false,
  setStartMenuOpen: (v) => set({ startMenuOpen: v, notifCenterOpen: false }),
  toggleStartMenu: () =>
    set((s) => ({ startMenuOpen: !s.startMenuOpen, notifCenterOpen: false })),

  notifCenterOpen: false,
  setNotifCenterOpen: (v) => set({ notifCenterOpen: v, startMenuOpen: false }),

  notifications: [],
  notify: (n) =>
    set((s) => ({
      notifications: [
        { ...n, id: uid("ntf"), createdAt: Date.now() },
        ...s.notifications,
      ].slice(0, 30),
    })),
  dismissNotification: (id) =>
    set((s) => ({
      notifications: s.notifications.filter((n) => n.id !== id),
    })),
  clearNotifications: () => set({ notifications: [] }),

  theme: "dark",
  setTheme: (t) => set({ theme: t }),
  toggleTheme: () =>
    set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),

  wallpaper: "aurora",
  setWallpaper: (w) => set({ wallpaper: w }),

  accent: "violet",
  setAccent: (a) => set({ accent: a }),

  volume: 65,
  setVolume: (v) => set({ volume: v }),
}))

export const ACCENTS: Record<
  AccentId,
  { name: string; from: string; to: string; ring: string; text: string; bg: string }
> = {
  violet: { name: "Violet", from: "#8b5cf6", to: "#6366f1", ring: "#8b5cf6", text: "#a78bfa", bg: "rgba(139,92,246,0.15)" },
  emerald: { name: "Emerald", from: "#10b981", to: "#059669", ring: "#10b981", text: "#34d399", bg: "rgba(16,185,129,0.15)" },
  rose: { name: "Rose", from: "#f43f5e", to: "#e11d48", ring: "#f43f5e", text: "#fb7185", bg: "rgba(244,63,94,0.15)" },
  amber: { name: "Amber", from: "#f59e0b", to: "#d97706", ring: "#f59e0b", text: "#fbbf24", bg: "rgba(245,158,11,0.15)" },
  cyan: { name: "Cyan", from: "#06b6d4", to: "#0891b2", ring: "#06b6d4", text: "#22d3ee", bg: "rgba(6,182,212,0.15)" },
  orange: { name: "Orange", from: "#fb923c", to: "#ea580c", ring: "#fb923c", text: "#fd9a3c", bg: "rgba(251,146,60,0.15)" },
}

export const WALLPAPER_CSS: Record<WallpaperId, string> = {
  aurora:
    "radial-gradient(1200px 800px at 12% 18%, #6d28d9 0%, transparent 55%), radial-gradient(1000px 700px at 85% 12%, #db2777 0%, transparent 50%), radial-gradient(1100px 900px at 78% 88%, #2563eb 0%, transparent 55%), radial-gradient(900px 700px at 18% 85%, #0ea5e9 0%, transparent 50%), linear-gradient(135deg, #0b1020 0%, #131a2e 100%)",
  mesh:
    "radial-gradient(800px 600px at 20% 30%, #7c3aed55, transparent), radial-gradient(700px 600px at 80% 20%, #06b6d455, transparent), radial-gradient(900px 700px at 60% 90%, #f59e0b44, transparent), linear-gradient(135deg, #0f172a, #1e293b)",
  sunset:
    "linear-gradient(160deg, #2b1055 0%, #7597de 100%), radial-gradient(700px 500px at 80% 80%, #ff7e5f 0%, transparent 50%)",
  ocean: "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)",
  forest: "linear-gradient(135deg, #134e5e 0%, #71b280 100%)",
  mono: "linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 100%)",
  grape:
    "radial-gradient(900px 700px at 15% 20%, #5b21b6 0%, transparent 55%), radial-gradient(800px 700px at 85% 80%, #9d174d 0%, transparent 55%), linear-gradient(135deg, #1e1b4b, #0b0716)",
}

export const WALLPAPER_CSS_LIGHT: Record<WallpaperId, string> = {
  aurora:
    "radial-gradient(1000px 700px at 12% 18%, #c4b5fd 0%, transparent 55%), radial-gradient(900px 700px at 85% 12%, #fbcfe8 0%, transparent 50%), radial-gradient(1000px 800px at 78% 88%, #bfdbfe 0%, transparent 55%), linear-gradient(135deg, #eef2ff 0%, #f8fafc 100%)",
  mesh:
    "radial-gradient(800px 600px at 20% 30%, #ddd6fe, transparent), radial-gradient(700px 600px at 80% 20%, #a5f3fc, transparent), radial-gradient(900px 700px at 60% 90%, #fde68a, transparent), linear-gradient(135deg, #f8fafc, #e2e8f0)",
  sunset: "linear-gradient(160deg, #ede9fe 0%, #fce7f3 100%)",
  ocean: "linear-gradient(135deg, #e0f2fe 0%, #cffafe 100%)",
  forest: "linear-gradient(135deg, #d1fae5 0%, #ecfccb 100%)",
  mono: "linear-gradient(135deg, #f5f5f5 0%, #e5e5e5 100%)",
  grape:
    "radial-gradient(900px 700px at 15% 20%, #ddd6fe 0%, transparent 55%), radial-gradient(800px 700px at 85% 80%, #fbcfe8 0%, transparent 55%), linear-gradient(135deg, #f5f3ff, #fdf2f8)",
}
