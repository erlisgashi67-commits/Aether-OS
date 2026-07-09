"use client"

import * as React from "react"
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  Star,
  ExternalLink,
  Globe,
  Lock,
  X,
} from "lucide-react"
import { useOS, ACCENTS } from "@/lib/os/store"
import { cn } from "@/lib/utils"
import type { AppProps } from "@/lib/os/types"

interface Bookmark {
  name: string
  url: string
  color: string
  letter: string
}

// Curated set of iframe-friendly sites
const BOOKMARKS: Bookmark[] = [
  { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Main_Page", color: "#6366f1", letter: "W" },
  { name: "OpenStreetMap", url: "https://www.openstreetmap.org", color: "#10b981", letter: "O" },
  { name: "Example", url: "https://example.com", color: "#f59e0b", letter: "E" },
  { name: "MDN Web Docs", url: "https://developer.mozilla.org", color: "#06b6d4", letter: "M" },
  { name: "Hacker News", url: "https://news.ycombinator.com", color: "#fb923c", letter: "Y" },
  { name: "Aether Docs", url: "https://aether.os/local", color: "#8b5cf6", letter: "A" },
]

function normalizeUrl(input: string): string {
  const v = input.trim()
  if (!v) return ""
  if (v === "about:home") return ""
  if (/^https?:\/\//i.test(v)) return v
  if (/^[\w-]+(\.[\w-]+)+/.test(v)) return `https://${v}`
  // treat as search
  return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(v)}`
}

export function Browser(_: AppProps) {
  const accent = useOS((s) => s.accent)
  const ac = ACCENTS[accent]
  const [input, setInput] = React.useState("")
  const [url, setUrl] = React.useState<string>("") // empty => home
  const [history, setHistory] = React.useState<string[]>([])
  const [idx, setIdx] = React.useState(-1)
  const [loading, setLoading] = React.useState(false)
  const iframeRef = React.useRef<HTMLIFrameElement>(null)

  const navigate = (raw: string, push = true) => {
    const next = normalizeUrl(raw)
    if (next === url) {
      setLoading(true)
      if (iframeRef.current) iframeRef.current.src = next
      return
    }
    if (next) {
      if (push) {
        const h = history.slice(0, idx + 1)
        setHistory([...h, next])
        setIdx(h.length)
      }
      setUrl(next)
      setInput(next)
      setLoading(true)
    } else {
      setUrl("")
      setInput("")
    }
  }

  const back = () => {
    if (idx <= 0) {
      setUrl("")
      setInput("")
      setIdx(-1)
      return
    }
    const ni = idx - 1
    setIdx(ni)
    const u = history[ni]
    setUrl(u)
    setInput(u)
  }
  const forward = () => {
    if (idx >= history.length - 1) return
    const ni = idx + 1
    setIdx(ni)
    const u = history[ni]
    setUrl(u)
    setInput(u)
  }
  const reload = () => {
    if (iframeRef.current && url) {
      setLoading(true)
      const cur = iframeRef.current.src
      iframeRef.current.src = "about:blank"
      // re-assign on next tick to force reload
      requestAnimationFrame(() => {
        if (iframeRef.current) iframeRef.current.src = cur
      })
    }
  }
  const home = () => {
    setUrl("")
    setInput("")
  }

  return (
    <div className="flex h-full flex-col bg-card">
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 border-b border-border/60 px-2.5 py-2">
        <button
          onClick={back}
          disabled={idx < 0 && !url}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          onClick={forward}
          disabled={idx >= history.length - 1}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ArrowRight className="size-4" />
        </button>
        <button
          onClick={reload}
          className={cn(
            "grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground",
            loading && "animate-os-spin",
          )}
        >
          <RotateCw className="size-4" />
        </button>
        <button
          onClick={home}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
        >
          <Home className="size-4" />
        </button>

        <form
          className="mx-1 flex flex-1 items-center"
          onSubmit={(e) => {
            e.preventDefault()
            navigate(input)
          }}
        >
          <div className="flex h-8 w-full items-center gap-2 rounded-lg border border-border/60 bg-background/50 px-2.5 focus-within:border-foreground/20">
            {url.startsWith("https") ? (
              <Lock className="size-3.5 shrink-0 text-emerald-500" />
            ) : (
              <Globe className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search Wikipedia or enter address"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
            />
            {input && (
              <button
                type="button"
                onClick={() => setInput("")}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </form>

        {url && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
            title="Open in new tab"
          >
            <ExternalLink className="size-4" />
          </a>
        )}
      </div>

      {/* Content */}
      <div className="relative flex-1 overflow-hidden bg-background">
        {url ? (
          <>
            <iframe
              ref={iframeRef}
              src={url}
              title="browser"
              className="absolute inset-0 size-full border-0 bg-white"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              onLoad={() => setLoading(false)}
              onError={() => setLoading(false)}
            />
            {loading && (
              <div className="absolute left-0 top-0 h-0.5 w-full overflow-hidden">
                <div
                  className="h-full w-1/3 animate-[os-shimmer_1.2s_linear_infinite] rounded-full"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${ac.text}, transparent)`,
                    backgroundSize: "200% 100%",
                  }}
                />
              </div>
            )}
          </>
        ) : (
          <HomePage onOpen={navigate} />
        )}
      </div>
    </div>
  )
}

function HomePage({ onOpen }: { onOpen: (url: string) => void }) {
  const accent = useOS((s) => s.accent)
  const ac = ACCENTS[accent]
  const [q, setQ] = React.useState("")

  return (
    <div className="os-scroll h-full overflow-y-auto">
      <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-10">
        <div className="mb-6 flex items-center gap-3">
          <span
            className="grid size-12 place-items-center rounded-2xl shadow-lg"
            style={{ background: `linear-gradient(135deg, ${ac.from}, ${ac.to})` }}
          >
            <Globe className="size-6 text-white" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Aether Browser</h1>
        </div>

        <form
          className="relative mb-8 w-full"
          onSubmit={(e) => {
            e.preventDefault()
            if (q.trim()) onOpen(q)
          }}
        >
          <Globe className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search the web or enter a URL"
            autoFocus
            className="h-12 w-full rounded-2xl border border-border bg-background/60 pl-12 pr-4 text-sm shadow-sm outline-none focus:border-foreground/20"
          />
        </form>

        <div className="w-full">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Star className="size-3.5" /> Bookmarks
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {BOOKMARKS.map((b) => (
              <button
                key={b.name}
                onClick={() => onOpen(b.url)}
                className="group flex flex-col items-center gap-2 rounded-xl border border-border/60 bg-background/40 p-4 transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md"
              >
                <span
                  className="grid size-11 place-items-center rounded-xl text-lg font-bold text-white shadow-md transition-transform group-hover:scale-110"
                  style={{ background: b.color }}
                >
                  {b.letter}
                </span>
                <span className="line-clamp-1 text-[12px] font-medium">{b.name}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="mt-8 text-center text-[11px] text-muted-foreground">
          Note: some websites block embedding for security. Use{" "}
          <ExternalLink className="inline size-3" /> to open in a new tab.
        </p>
      </div>
    </div>
  )
}
