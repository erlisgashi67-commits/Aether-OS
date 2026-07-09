"use client"

import * as React from "react"
import { useOS, ACCENTS } from "@/lib/os/store"
import { getApp } from "@/lib/os/registry"
import type { AppProps } from "@/lib/os/types"

/* ----------------------------- Types & helpers ---------------------------- */

interface VFile {
  id: string
  name: string
  type: string
  parentId?: string | null
  content?: string | null
  language?: string | null
  createdAt: string
  updatedAt: string
}

type Line = {
  id: number
  kind: "sys" | "in" | "out" | "err" | "ai"
  node: React.ReactNode
}

let lineSeq = 0
const nextLineId = () => ++lineSeq

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json() as Promise<T>
}

/* -------------------------------- Banner ---------------------------------- */

const BANNER = (
  <div className="leading-tight">
    <pre className="text-[10px] sm:text-xs leading-[1.05] m-0">{`
   ▄▀█ █▀█ █▀█ ▀█▀ █▀▀ ▄▀█ █▄░█
   █▀█ █▀▀ █▀█ ░█░ █▄▄ █▀█ █░▀█
`}</pre>
    <div className="mt-1 text-emerald-400/90">
      <span className="text-emerald-300">Aether OS</span> v1.0 &mdash; aether-sh
      1.0
    </div>
    <div className="text-emerald-300/60 mt-1">
      Type <span className="text-emerald-300 font-semibold">&apos;help&apos;</span>{" "}
      for a list of commands.
    </div>
  </div>
)

/* -------------------------------- Help ------------------------------------ */

const HELP_TEXT = (
  <div className="space-y-0.5">
    <div className="text-emerald-300/90 mb-1">Available commands:</div>
    {[
      ["help", "Show this help text"],
      ["ls [folder]", "List files & folders at root (or inside a folder)"],
      ["cat <name>", "Print a file's contents"],
      ["touch <name>", "Create an empty file"],
      ["mkdir <name>", "Create a folder"],
      ["echo <text>", "Print text"],
      ["date", "Print current date & time"],
      ["whoami", "Print current user"],
      ["clear", "Clear the screen"],
      ["theme", "Toggle OS light/dark theme"],
      ["open <app>", "Open an app (ai-assistant, files, notes, code-editor, …)"],
      ["neofetch", "Show system info"],
      ["about", "About Aether OS"],
      ["ai <question>", "Ask Aether AI anything"],
    ].map(([cmd, desc]) => (
      <div key={cmd} className="grid grid-cols-[140px_1fr] gap-2">
        <span className="text-emerald-300">{cmd}</span>
        <span className="text-emerald-100/70">{desc}</span>
      </div>
    ))}
  </div>
)

const NEOFETCH = (
  <div className="flex flex-col sm:flex-row gap-4">
    <pre className="text-[10px] leading-[1.05] text-emerald-300 m-0 select-none">{`
      ░░░░░░░░░░░░░░░░░░░
      ░░  ░░░░░░░░░░░░░░░
      ░░  ░░░░  ░░░░░░░░░
      ░░  ░░░░  ░░░░░░░░░
      ░░  ░░░░  ░░░░░░░░░
      ░░░░░░░░░░░░░░░░░░░
      ░░  ░░░░  ░░░░░░░░░
      ░░  ░░░░  ░░░░░░░░░
      ░░  ░░░░  ░░░░░░░░░
      ░░░░░░░░░░░░░░░░░░░
`}</pre>
    <div className="space-y-0.5 text-[12px]">
      <div className="text-emerald-300 font-semibold">guest@aether</div>
      <div className="text-emerald-300/60">────────────────</div>
      <div>
        <span className="text-emerald-300">OS</span> : Aether OS 1.0
      </div>
      <div>
        <span className="text-emerald-300">Host</span>: Aether Cloud Sandbox
      </div>
      <div>
        <span className="text-emerald-300">Shell</span>: aether-sh 1.0
      </div>
      <div>
        <span className="text-emerald-300">WM</span> : Aether WindowManager
      </div>
      <div>
        <span className="text-emerald-300">CPU</span>: Z.ai LLM (1 core)
      </div>
      <div>
        <span className="text-emerald-300">Mem</span>: ∞ / ∞ MiB
      </div>
      <div>
        <span className="text-emerald-300">Uptime</span>: ∞
      </div>
      <div className="pt-1 flex gap-1">
        <span className="inline-block w-3 h-3 rounded-sm bg-emerald-400" />
        <span className="inline-block w-3 h-3 rounded-sm bg-emerald-300" />
        <span className="inline-block w-3 h-3 rounded-sm bg-cyan-400" />
        <span className="inline-block w-3 h-3 rounded-sm bg-violet-400" />
        <span className="inline-block w-3 h-3 rounded-sm bg-rose-400" />
        <span className="inline-block w-3 h-3 rounded-sm bg-amber-400" />
      </div>
    </div>
  </div>
)

/* ------------------------------- Component -------------------------------- */

export function Terminal(_: AppProps) {
  const accent = useOS((s) => s.accent)
  const openApp = useOS((s) => s.openApp)
  const ac = ACCENTS[accent] ?? ACCENTS.emerald

  const [lines, setLines] = React.useState<Line[]>(() => [
    { id: nextLineId(), kind: "sys", node: BANNER },
  ])
  const [input, setInput] = React.useState("")
  const [history, setHistory] = React.useState<string[]>([])
  const [historyIndex, setHistoryIndex] = React.useState<number | null>(null)
  const [busy, setBusy] = React.useState(false)

  const inputRef = React.useRef<HTMLInputElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const linesEndRef = React.useRef<HTMLDivElement>(null)

  /* Auto-scroll to bottom on new lines */
  React.useEffect(() => {
    linesEndRef.current?.scrollIntoView({ block: "end" })
  }, [lines, busy])

  /* Helpers for pushing output */
  const push = React.useCallback(
    (node: React.ReactNode, kind: Line["kind"] = "out") => {
      setLines((prev) => [...prev, { id: nextLineId(), kind, node }])
    },
    [],
  )
  const pushErr = React.useCallback(
    (msg: string) => push(<span className="text-rose-400">{msg}</span>, "err"),
    [push],
  )

  /* --------------------------- Command implementations -------------------- */

  const cmdLs = async (args: string[]) => {
    const target = args[0]
    let parentId = "root"
    if (target) {
      // Find a folder by name at root
      try {
        const { files } = await api<{ files: VFile[] }>("/api/files?parentId=root")
        const folder = files.find((f) => f.type === "folder" && f.name === target)
        if (!folder) {
          pushErr(`ls: cannot access '${target}': no such folder`)
          return
        }
        parentId = folder.id
      } catch {
        pushErr("ls: failed to list root (api unavailable)")
        return
      }
    }
    try {
      const { files } = await api<{ files: VFile[] }>(
        `/api/files?parentId=${encodeURIComponent(parentId)}`,
      )
      if (files.length === 0) {
        push(<span className="text-emerald-300/60">(empty)</span>)
        return
      }
      const sorted = [...files].sort((a, b) => {
        if (a.type !== b.type) return a.type === "folder" ? -1 : 1
        return a.name.localeCompare(b.name)
      })
      push(
        <div className="flex flex-wrap gap-x-5 gap-y-0.5">
          {sorted.map((f) =>
            f.type === "folder" ? (
              <span key={f.id} className="text-cyan-300 font-medium">
                {f.name}/
              </span>
            ) : (
              <span key={f.id} className="text-emerald-100/85">
                {f.name}
              </span>
            ),
          )}
        </div>,
      )
    } catch {
      pushErr("ls: failed to list files (api unavailable)")
    }
  }

  const cmdCat = async (args: string[]) => {
    if (!args[0]) {
      pushErr("cat: missing file name")
      return
    }
    const name = args[0]
    try {
      const { files } = await api<{ files: VFile[] }>("/api/files?parentId=root")
      const file = files.find((f) => f.type === "file" && f.name === name)
      if (!file) {
        pushErr(`cat: ${name}: no such file`)
        return
      }
      const { file: full } = await api<{ file: VFile }>(
        `/api/files/${file.id}`,
      )
      const content = full.content ?? ""
      push(
        <pre className="whitespace-pre-wrap break-words text-emerald-100/90 m-0">
          {content || <span className="text-emerald-300/50">(empty file)</span>}
        </pre>,
      )
    } catch {
      pushErr("cat: failed (api unavailable)")
    }
  }

  const cmdTouch = async (args: string[]) => {
    if (!args[0]) {
      pushErr("touch: missing file name")
      return
    }
    const name = args[0]
    try {
      const { file } = await api<{ file: VFile }>("/api/files", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, type: "file", content: "", language: "txt" }),
      })
      push(<span>created <span className="text-emerald-300">{file.name}</span></span>)
    } catch {
      pushErr("touch: failed (api unavailable)")
    }
  }

  const cmdMkdir = async (args: string[]) => {
    if (!args[0]) {
      pushErr("mkdir: missing folder name")
      return
    }
    const name = args[0]
    try {
      await api<{ file: VFile }>("/api/files", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, type: "folder" }),
      })
      push(
        <span>
          created folder <span className="text-cyan-300">{name}</span>
        </span>,
      )
    } catch {
      pushErr("mkdir: failed (api unavailable)")
    }
  }

  const cmdOpen = (args: string[]) => {
    if (!args[0]) {
      pushErr("open: missing app id. Try: files, notes, code-editor, …")
      return
    }
    const id = args[0]
    const app = getApp(id)
    if (!app) {
      pushErr(`open: unknown app '${id}'`)
      return
    }
    openApp(app)
    push(
      <span>
        opening <span className="text-emerald-300">{app.title}</span>…
      </span>,
    )
  }

  const cmdAi = async (args: string[]) => {
    const question = args.join(" ").trim()
    if (!question) {
      pushErr("ai: ask a question. e.g. ai what is the meaning of life?")
      return
    }
    const placeholderId = nextLineId()
    setLines((prev) => [
      ...prev,
      {
        id: placeholderId,
        kind: "ai",
        node: (
          <span className="text-violet-300/80 inline-flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
            thinking…
          </span>
        ),
      },
    ])
    setBusy(true)
    try {
      const r = await api<{ sessionId: string; reply: string }>("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: question }),
      })
      setLines((prev) =>
        prev
          .filter((l) => l.id !== placeholderId)
          .concat([
            {
              id: nextLineId(),
              kind: "ai",
              node: (
                <div className="border-l-2 border-violet-400/50 pl-3 py-0.5">
                  <div className="text-violet-300 text-[11px] uppercase tracking-wider mb-0.5">
                    Aether AI
                  </div>
                  <pre className="whitespace-pre-wrap break-words font-mono text-emerald-50/90 m-0 text-[13px]">
                    {r.reply}
                  </pre>
                </div>
              ),
            },
          ]),
      )
    } catch {
      setLines((prev) =>
        prev
          .filter((l) => l.id !== placeholderId)
          .concat([
            {
              id: nextLineId(),
              kind: "err",
              node: (
                <span className="text-rose-400">
                  ai: request failed (api unavailable)
                </span>
              ),
            },
          ]),
      )
    } finally {
      setBusy(false)
    }
  }

  const cmdTheme = () => {
    useOS.getState().toggleTheme()
    push(
      <span>
        theme toggled →{" "}
        <span className="text-emerald-300">
          {useOS.getState().theme}
        </span>
      </span>,
    )
  }

  /* ----------------------------- Command router --------------------------- */

  const runCommand = React.useCallback(
    async (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return
      const [cmd, ...args] = trimmed.split(/\s+/)
      switch (cmd.toLowerCase()) {
        case "help":
          push(HELP_TEXT)
          break
        case "ls":
        case "dir":
          await cmdLs(args)
          break
        case "cat":
          await cmdCat(args)
          break
        case "touch":
          await cmdTouch(args)
          break
        case "mkdir":
          await cmdMkdir(args)
          break
        case "echo":
          push(<span>{args.join(" ")}</span>)
          break
        case "date":
          push(<span>{new Date().toString()}</span>)
          break
        case "whoami":
          push(<span>guest</span>)
          break
        case "clear":
          setLines([])
          break
        case "theme":
          cmdTheme()
          break
        case "open":
          cmdOpen(args)
          break
        case "neofetch":
          push(NEOFETCH)
          break
        case "about":
          push(
            <div className="space-y-1 max-w-prose">
              <div>
                <span className="text-emerald-300 font-semibold">
                  Aether OS
                </span>{" "}
                &mdash; an AI-native browser desktop.
              </div>
              <div className="text-emerald-100/75">
                Built with Next.js 16, TypeScript, Tailwind CSS 4, shadcn/ui and
                Monaco Editor. The shell you&apos;re looking at is aether-sh,
                with a direct line to the Aether AI. Every window, every file,
                every command is yours to compose.
              </div>
              <div className="text-emerald-300/60 text-[11px] mt-1">
                © Aether Systems &middot; in the cloud, for you.
              </div>
            </div>,
          )
          break
        case "ai":
          await cmdAi(args)
          break
        default:
          push(
            <span className="text-rose-400">
              command not found: {cmd}. Type{" "}
              <span className="text-emerald-300">&apos;help&apos;</span>.
            </span>,
            "err",
          )
      }
    },
    [],
  )

  /* ----------------------------- Submit handler --------------------------- */

  const onSubmit = async () => {
    const raw = input
    if (raw.trim().length > 0) {
      setHistory((h) => [...h, raw])
    }
    setHistoryIndex(null)
    // Echo the input line
    setLines((prev) => [
      ...prev,
      {
        id: nextLineId(),
        kind: "in",
        node: (
          <span>
            <span style={{ color: ac.text }}>guest@aether</span>
            <span className="text-emerald-300/60">:~$ </span>
            <span className="text-emerald-100">{raw}</span>
          </span>
        ),
      },
    ])
    setInput("")
    await runCommand(raw)
  }

  /* --------------------------- Keyboard handling -------------------------- */

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      if (!busy) void onSubmit()
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      if (history.length === 0) return
      const idx =
        historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1)
      setHistoryIndex(idx)
      setInput(history[idx])
    } else if (e.key === "ArrowDown") {
      e.preventDefault()
      if (historyIndex === null) return
      const idx = historyIndex + 1
      if (idx >= history.length) {
        setHistoryIndex(null)
        setInput("")
      } else {
        setHistoryIndex(idx)
        setInput(history[idx])
      }
    } else if (e.key === "l" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      setLines([])
    } else if (e.key === "c" && e.ctrlKey) {
      // ctrl-c: cancel current line
      e.preventDefault()
      setLines((prev) => [
        ...prev,
        {
          id: nextLineId(),
          kind: "in",
          node: (
            <span>
              <span style={{ color: ac.text }}>guest@aether</span>
              <span className="text-emerald-300/60">:~$ </span>
              <span className="text-emerald-100">{input}</span>
              <span className="text-rose-400">^C</span>
            </span>
          ),
        },
      ])
      setInput("")
      setHistoryIndex(null)
    }
  }

  /* -------------------------------- Render -------------------------------- */

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#0b0e14] text-emerald-50 font-mono text-[13px] leading-relaxed select-text"
      onClick={() => inputRef.current?.focus()}
      role="application"
      aria-label="Aether Terminal"
    >
      {/* subtle scanline overlay */}
      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-[0.06] mix-blend-overlay"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1px, transparent 1px, transparent 3px)",
        }}
      />
      {/* subtle vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(120% 100% at 50% 0%, transparent 60%, rgba(0,0,0,0.35) 100%)",
        }}
      />

      <div
        ref={scrollRef}
        className="os-scroll relative z-0 h-full w-full overflow-y-auto px-3 py-3 sm:px-4 sm:py-4"
      >
        <div className="space-y-1.5">
          {lines.map((l) => (
            <div
              key={l.id}
              className={
                "whitespace-pre-wrap break-words " +
                (l.kind === "in"
                  ? "shrink-0"
                  : l.kind === "err"
                    ? ""
                    : l.kind === "ai"
                      ? ""
                      : "text-emerald-100/90")
              }
            >
              {l.node}
            </div>
          ))}

          {/* Live input line */}
          <div className="flex items-center gap-1">
            <span style={{ color: ac.text }} className="font-semibold">
              guest@aether
            </span>
            <span className="text-emerald-300/60">:~$&nbsp;</span>
            <input
              ref={inputRef}
              value={input}
              disabled={busy}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              aria-label="terminal input"
              className="flex-1 bg-transparent outline-none border-0 text-emerald-50 caret-emerald-300 placeholder:text-emerald-300/30"
              placeholder={busy ? "wait…" : "type a command"}
            />
          </div>
          <div ref={linesEndRef} />
        </div>
      </div>
    </div>
  )
}
