"use client"

import * as React from "react"
import { Check, Monitor, Palette, ImageIcon, Info, Keyboard } from "lucide-react"
import { useOS, ACCENTS, WALLPAPER_CSS, WALLPAPER_CSS_LIGHT } from "@/lib/os/store"
import type { AccentId, WallpaperId, AppProps } from "@/lib/os/types"
import { cn } from "@/lib/utils"

const WALLPAPERS: { id: WallpaperId; name: string }[] = [
  { id: "aurora", name: "Aurora" },
  { id: "mesh", name: "Mesh" },
  { id: "sunset", name: "Sunset" },
  { id: "ocean", name: "Ocean" },
  { id: "forest", name: "Forest" },
  { id: "grape", name: "Grape" },
  { id: "mono", name: "Mono" },
]

const ACCENT_LIST: AccentId[] = ["violet", "emerald", "rose", "amber", "cyan", "orange"]

export function Settings(_: AppProps) {
  const theme = useOS((s) => s.theme)
  const setTheme = useOS((s) => s.setTheme)
  const wallpaper = useOS((s) => s.wallpaper)
  const setWallpaper = useOS((s) => s.setWallpaper)
  const accent = useOS((s) => s.accent)
  const setAccent = useOS((s) => s.setAccent)
  const volume = useOS((s) => s.volume)
  const setVolume = useOS((s) => s.setVolume)

  const [tab, setTab] = React.useState<"appearance" | "about" | "shortcuts">("appearance")

  return (
    <div className="flex h-full bg-card">
      {/* Sidebar */}
      <div className="w-44 shrink-0 border-r border-border/60 bg-muted/20 p-2">
        <div className="px-2 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Settings
        </div>
        {[
          { id: "appearance", label: "Appearance", icon: Palette },
          { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
          { id: "about", label: "About", icon: Info },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors",
                tab === t.id
                  ? "bg-foreground/10 font-medium"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Content */}
      <div className="os-scroll flex-1 overflow-y-auto p-6">
        {tab === "appearance" && (
          <div className="mx-auto max-w-lg space-y-7">
            <section>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Monitor className="size-4 text-muted-foreground" /> Theme
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {(["light", "dark"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTheme(t)}
                    className={cn(
                      "relative overflow-hidden rounded-xl border p-3 text-left transition-all",
                      theme === t
                        ? "border-foreground/30 ring-2 ring-foreground/20"
                        : "border-border hover:border-foreground/20",
                    )}
                  >
                    <div
                      className="mb-2 h-16 rounded-lg"
                      style={{
                        background:
                          t === "dark"
                            ? "linear-gradient(135deg,#0b1020,#1e293b)"
                            : "linear-gradient(135deg,#f8fafc,#e2e8f0)",
                      }}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium capitalize">{t}</span>
                      {theme === t && <Check className="size-4 text-foreground" />}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <ImageIcon className="size-4 text-muted-foreground" /> Wallpaper
              </h3>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {WALLPAPERS.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => setWallpaper(w.id)}
                    className={cn(
                      "group relative aspect-[4/3] overflow-hidden rounded-xl border transition-all",
                      wallpaper === w.id
                        ? "border-foreground/40 ring-2 ring-foreground/25"
                        : "border-border hover:border-foreground/20",
                    )}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          theme === "light"
                            ? WALLPAPER_CSS_LIGHT[w.id]
                            : WALLPAPER_CSS[w.id],
                      }}
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1.5">
                      <span className="text-[11px] font-medium text-white">{w.name}</span>
                    </div>
                    {wallpaper === w.id && (
                      <div className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-white text-black">
                        <Check className="size-3" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Palette className="size-4 text-muted-foreground" /> Accent color
              </h3>
              <div className="flex flex-wrap gap-3">
                {ACCENT_LIST.map((a) => {
                  const c = ACCENTS[a]
                  return (
                    <button
                      key={a}
                      onClick={() => setAccent(a)}
                      className={cn(
                        "flex flex-col items-center gap-1.5",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-10 place-items-center rounded-full ring-offset-2 ring-offset-card transition-all",
                          accent === a ? "ring-2" : "ring-0 hover:scale-110",
                        )}
                        style={{
                          background: `linear-gradient(135deg, ${c.from}, ${c.to})`,
                          boxShadow: `0 4px 12px ${c.from}55`,
                          ...(accent === a ? { ["--tw-ring-color" as string]: c.ring } : {}),
                        }}
                      >
                        {accent === a && <Check className="size-4 text-white" />}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            <section>
              <h3 className="mb-3 text-sm font-semibold">System volume</h3>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-foreground/15"
                  style={{ accentColor: ACCENTS[accent].text }}
                />
                <span className="w-10 text-right text-sm tabular-nums text-muted-foreground">
                  {volume}%
                </span>
              </div>
            </section>
          </div>
        )}

        {tab === "shortcuts" && (
          <div className="mx-auto max-w-lg space-y-2">
            <h3 className="mb-3 text-sm font-semibold">Keyboard shortcuts</h3>
            {[
              { keys: ["Ctrl", "K"], label: "Open AI Assistant" },
              { keys: ["Ctrl", "`"], label: "Open Terminal" },
              { keys: ["Esc"], label: "Close start menu" },
              { keys: ["Double-click", "title bar"], label: "Maximize / restore window" },
              { keys: ["Drag", "title bar"], label: "Move window" },
              { keys: ["Drag", "window edge"], label: "Resize window" },
            ].map((s) => (
              <div
                key={s.label}
                className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2.5"
              >
                <span className="text-[13px]">{s.label}</span>
                <div className="flex gap-1">
                  {s.keys.map((k) => (
                    <kbd
                      key={k}
                      className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "about" && (
          <div className="mx-auto max-w-lg space-y-5">
            <div className="flex items-center gap-4">
              <div className="grid size-16 place-items-center rounded-2xl border border-white/15 bg-[#0c1020]">
                <svg width="36" height="36" viewBox="0 0 40 40" fill="none">
                  <path
                    d="M20 4 L34 12 L34 28 L20 36 L6 28 L6 12 Z"
                    stroke="url(#ab-g)"
                    strokeWidth="1.6"
                    fill="rgba(139,92,246,0.1)"
                  />
                  <circle cx="20" cy="20" r="4.5" fill="url(#ab-g)" />
                  <defs>
                    <linearGradient id="ab-g" x1="0" y1="0" x2="40" y2="40">
                      <stop stopColor="#a78bfa" />
                      <stop offset="0.5" stopColor="#ec4899" />
                      <stop offset="1" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-semibold">Aether OS</h2>
                <p className="text-sm text-muted-foreground">Version 1.0 · AI-native</p>
              </div>
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Aether OS is an AI-first operating system that lives entirely in your
              browser. It blends a desktop window manager with an AI copilot that can
              write code, create files, and explain anything on your screen.
            </p>
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              {[
                ["Engine", "Next.js 16 + React 19"],
                ["AI", "Z.ai LLM"],
                ["Editor", "Monaco"],
                ["Storage", "SQLite · Prisma"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                  <div className="text-muted-foreground">{k}</div>
                  <div className="font-medium">{v}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
