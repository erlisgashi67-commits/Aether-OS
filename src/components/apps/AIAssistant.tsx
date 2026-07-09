"use client"

import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { motion, AnimatePresence } from "framer-motion"
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter"
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism"
import ReactMarkdown from "react-markdown"
import {
  Sparkles,
  Plus,
  Send,
  Trash2,
  Copy,
  Check,
  StickyNote,
  Loader2,
  MessageSquare,
  Code2,
  Lightbulb,
  BookOpen,
  Zap,
} from "lucide-react"
import { toast } from "sonner"
import { useOS, ACCENTS } from "@/lib/os/store"
import { getApp } from "@/lib/os/registry"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { AppProps } from "@/lib/os/types"

interface ChatMsg {
  id: string
  role: "user" | "assistant"
  content: string
  streaming?: boolean
}

interface Session {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

const SUGGESTIONS = [
  { icon: Code2, label: "Write a debounce function" },
  { icon: BookOpen, label: "Explain async/await" },
  { icon: Lightbulb, label: "Brainstorm app ideas" },
  { icon: StickyNote, label: "Create a study note" },
  { icon: Zap, label: "Optimize a React component" },
  { icon: MessageSquare, label: "Draft a friendly email" },
]

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) {
    let msg = "Request failed"
    try {
      const j = (await r.json()) as { error?: string }
      if (j?.error) msg = j.error
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return r.json() as Promise<T>
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diff = Math.max(0, now - then)
  const min = 60 * 1000
  const hr = 60 * min
  const day = 24 * hr
  if (diff < min) return "just now"
  if (diff < hr) return `${Math.floor(diff / min)}m ago`
  if (diff < day) return `${Math.floor(diff / hr)}h ago`
  if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`
  return new Date(iso).toLocaleDateString()
}

// ---------- Code block with copy button ----------
function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = React.useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="group relative my-2 overflow-hidden rounded-lg border border-white/10">
      <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-white/50">
          {language || "code"}
        </span>
        <button
          onClick={copy}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="size-3" /> Copied
            </>
          ) : (
            <>
              <Copy className="size-3" /> Copy
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || "text"}
        style={oneDark}
        customStyle={{
          margin: 0,
          padding: "0.85rem 1rem",
          fontSize: "0.78rem",
          background: "transparent",
        }}
        codeTagProps={{ style: { fontFamily: "var(--font-mono)" } }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  )
}

// ---------- Markdown renderer ----------
function Markdown({ children }: { children: string }) {
  return (
    <div className="os-prose">
      <ReactMarkdown
        components={{
          code({ className, children, ...rest }) {
            const match = /language-(\w+)/.exec(className || "")
            const codeStr = String(children).replace(/\n$/, "")
            if (match) {
              return <CodeBlock language={match[1]} code={codeStr} />
            }
            return (
              <code className={className} {...rest}>
                {children}
              </code>
            )
          },
          a({ children, ...rest }) {
            return (
              <a
                {...rest}
                target="_blank"
                rel="noreferrer noopener"
                className="text-accent-fg underline underline-offset-2"
              >
                {children}
              </a>
            )
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}

// ---------- Typing indicator ----------
function TypingDots({ color }: { color: string }) {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-2 rounded-full"
          style={{
            background: color,
            animation: `os-typing 1.2s ease-in-out ${i * 0.15}s infinite`,
          }}
        />
      ))}
      <style>{`@keyframes os-typing{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}`}</style>
    </div>
  )
}

// ---------- Assistant avatar ----------
function Avatar({ from, to }: { from: string; to: string }) {
  return (
    <div
      className="grid size-7 shrink-0 place-items-center rounded-full shadow-md"
      style={{
        background: `linear-gradient(135deg, ${from}, ${to})`,
      }}
    >
      <Sparkles className="size-3.5 text-white" />
    </div>
  )
}

export function AIAssistant(props: AppProps) {
  const qc = useQueryClient()
  const accent = useOS((s) => s.accent)
  const openApp = useOS((s) => s.openApp)
  const ac = ACCENTS[accent]

  const [sessionId, setSessionId] = React.useState<string | null>(null)
  const [messages, setMessages] = React.useState<ChatMsg[]>([])
  const [input, setInput] = React.useState("")
  const [waiting, setWaiting] = React.useState(false)
  const [streamingId, setStreamingId] = React.useState<string | null>(null)
  const streamingFullRef = React.useRef<string>("")
  const idCounter = React.useRef(0)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const taRef = React.useRef<HTMLTextAreaElement>(null)
  const initialPromptSent = React.useRef(false)

  const newId = () => `tmp-${idCounter.current++}`

  // Sessions list
  const { data: sessionsData } = useQuery({
    queryKey: ["chat-sessions"],
    queryFn: () => api<{ sessions: Session[] }>("/api/chat-sessions"),
    refetchInterval: 15000,
  })
  const sessions = sessionsData?.sessions ?? []

  const createSessionMut = useMutation({
    mutationFn: () =>
      api<{ session: Session }>("/api/chat-sessions", { method: "POST" }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["chat-sessions"] })
      setSessionId(res.session.id)
      setMessages([])
      setStreamingId(null)
      streamingFullRef.current = ""
      setWaiting(false)
    },
  })

  const deleteSessionMut = useMutation({
    mutationFn: (id: string) =>
      api(`/api/chat-sessions?id=${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["chat-sessions"] })
      if (sessionId === id) {
        setSessionId(null)
        setMessages([])
      }
    },
  })

  const loadSession = React.useCallback(async (id: string) => {
    setStreamingId(null)
    streamingFullRef.current = ""
    setWaiting(false)
    try {
      const res = await api<{
        session: Session
        messages: { id: string; role: string; content: string }[]
      }>(`/api/chat-sessions?id=${id}`)
      setSessionId(res.session.id)
      setMessages(
        res.messages.map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      )
    } catch {
      toast.error("Couldn't load this conversation.")
    }
  }, [])

  // Typewriter effect
  React.useEffect(() => {
    if (!streamingId) return
    const full = streamingFullRef.current
    let i = 0
    const step = Math.max(2, Math.ceil(full.length / 200))
    const interval = window.setInterval(() => {
      i += step
      setMessages((prev) =>
        prev.map((m) =>
          m.id === streamingId ? { ...m, content: full.slice(0, i) } : m,
        ),
      )
      if (i >= full.length) {
        window.clearInterval(interval)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamingId
              ? { ...m, content: full, streaming: false }
              : m,
          ),
        )
        setStreamingId(null)
        streamingFullRef.current = ""
      }
    }, 12)
    return () => window.clearInterval(interval)
  }, [streamingId])

  // Auto-scroll on new content
  React.useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, waiting])

  // Auto-grow textarea
  React.useEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = "auto"
    ta.style.height = `${Math.min(ta.scrollHeight, 6 * 22)}px`
  }, [input])

  const finalizeStreaming = React.useCallback(() => {
    if (!streamingId) return
    const full = streamingFullRef.current
    setMessages((prev) =>
      prev.map((m) =>
        m.id === streamingId ? { ...m, content: full, streaming: false } : m,
      ),
    )
    setStreamingId(null)
    streamingFullRef.current = ""
  }, [streamingId])

  const send = React.useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || waiting) return

      // Skip any in-flight typewriter
      if (streamingId) finalizeStreaming()

      const userMsg: ChatMsg = {
        id: newId(),
        role: "user",
        content: trimmed,
      }
      const placeholderId = newId()
      const placeholder: ChatMsg = {
        id: placeholderId,
        role: "assistant",
        content: "",
        streaming: true,
      }
      setMessages((prev) => [...prev, userMsg, placeholder])
      setInput("")
      setWaiting(true)

      try {
        const res = await api<{ sessionId: string; reply: string }>(
          "/api/ai/chat",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              sessionId: sessionId ?? undefined,
              message: trimmed,
            }),
          },
        )
        setSessionId(res.sessionId)
        qc.invalidateQueries({ queryKey: ["chat-sessions"] })
        streamingFullRef.current = res.reply
        setWaiting(false)
        setStreamingId(placeholderId)
      } catch (err) {
        setWaiting(false)
        const msg =
          err instanceof Error ? err.message : "Something went wrong."
        setMessages((prev) =>
          prev.map((m) =>
            m.id === placeholderId
              ? {
                  ...m,
                  content: `⚠️ ${msg}`,
                  streaming: false,
                }
              : m,
          ),
        )
        toast.error("Aether couldn't reply. " + msg)
      }
    },
    [sessionId, waiting, streamingId, finalizeStreaming, qc],
  )

  // Auto-send initial prompt from payload (once, on mount)
  React.useEffect(() => {
    if (initialPromptSent.current) return
    const p = props.payload?.initialPrompt
    if (typeof p === "string" && p.trim().length > 0) {
      initialPromptSent.current = true
      void send(p)
    }
  }, [])

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      void send(input)
    }
  }

  const createNote = async (content: string) => {
    const firstLine = content.split("\n").find((l) => l.trim().length > 0)
    const title = (firstLine ?? "From Aether").replace(/^[#*\s]+/, "").slice(0, 60) || "From Aether"
    try {
      await api("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, content }),
      })
      qc.invalidateQueries({ queryKey: ["notes"] })
      const notesApp = getApp("notes")
      if (notesApp) openApp(notesApp)
      toast.success("Note created", { description: title })
    } catch {
      toast.error("Couldn't create note.")
    }
  }

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success("Copied to clipboard")
    } catch {
      toast.error("Couldn't copy.")
    }
  }

  return (
    <div
      className="flex h-full w-full overflow-hidden bg-background text-foreground"
      style={
        {
          ["--accent-fg" as string]: ac.text,
        } as React.CSSProperties
      }
    >
      {/* ---------- Sidebar ---------- */}
      <aside className="flex w-52 shrink-0 flex-col border-r border-border/60 bg-muted/20">
        <div className="p-2.5">
          <Button
            onClick={() => createSessionMut.mutate()}
            size="sm"
            className="w-full justify-start gap-1.5"
            disabled={createSessionMut.isPending}
            style={{
              background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
              color: "#fff",
              borderColor: "transparent",
            }}
          >
            <Plus className="size-4" /> New chat
          </Button>
        </div>
        <div className="os-scroll flex-1 overflow-y-auto px-1.5 pb-2">
          {sessions.length === 0 ? (
            <div className="px-3 py-6 text-center text-[11px] text-muted-foreground">
              No conversations yet.
            </div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "group relative mb-1 flex cursor-pointer flex-col gap-0.5 rounded-lg px-2.5 py-2 transition-colors",
                  sessionId === s.id
                    ? "bg-foreground/10"
                    : "hover:bg-foreground/5",
                )}
                onClick={() => loadSession(s.id)}
                style={
                  sessionId === s.id
                    ? { boxShadow: `inset 2px 0 0 ${ac.from}` }
                    : undefined
                }
              >
                <span className="line-clamp-1 pr-5 text-[12.5px] font-medium">
                  {s.title || "New conversation"}
                </span>
                <span className="text-[10px] text-muted-foreground/80">
                  {relativeTime(s.updatedAt)}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteSessionMut.mutate(s.id)
                  }}
                  className="absolute right-1.5 top-1.5 hidden size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive group-hover:grid"
                  title="Delete conversation"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="border-t border-border/60 px-3 py-2 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Sparkles
              className="size-3"
              style={{ color: ac.text }}
            />
            Aether · powered by Z.ai
          </span>
        </div>
      </aside>

      {/* ---------- Main chat ---------- */}
      <section className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex items-center gap-2.5 border-b border-border/60 px-4 py-2.5">
          <div
            className="grid size-8 place-items-center rounded-lg shadow-md"
            style={{
              background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
            }}
          >
            <Sparkles className="size-4 text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-[14px] font-semibold">Aether Assistant</div>
            <div className="text-[11px] text-muted-foreground">
              Your AI copilot
            </div>
          </div>
        </header>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="os-scroll flex-1 overflow-y-auto px-3 py-4 sm:px-5"
        >
          {messages.length === 0 && !waiting ? (
            <EmptyState ac={ac} onPick={(p) => void send(p)} />
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-3.5">
              <AnimatePresence initial={false}>
                {messages.map((m) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className={cn(
                      "group flex gap-2.5",
                      m.role === "user" ? "justify-end" : "justify-start",
                    )}
                  >
                    {m.role === "assistant" && (
                      <Avatar from={ac.from} to={ac.to} />
                    )}
                    <div
                      className={cn(
                        "flex max-w-[85%] flex-col gap-1",
                        m.role === "user" ? "items-end" : "items-start",
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-2xl px-3.5 py-2.5 text-[13px]",
                          m.role === "user"
                            ? "rounded-br-sm text-white"
                            : "rounded-bl-sm bg-card text-card-foreground border border-border/50",
                        )}
                        style={
                          m.role === "user"
                            ? {
                                background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
                              }
                            : undefined
                        }
                      >
                        {m.role === "assistant" ? (
                          m.content.length === 0 && m.streaming ? (
                            <TypingDots color={ac.text} />
                          ) : (
                            <>
                              <Markdown>{m.content}</Markdown>
                              {m.streaming && (
                                <span
                                  className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm align-middle"
                                  style={{ background: ac.text }}
                                />
                              )}
                            </>
                          )
                        ) : (
                          <span className="whitespace-pre-wrap break-words">
                            {m.content}
                          </span>
                        )}
                      </div>
                      {m.role === "assistant" &&
                        !m.streaming &&
                        m.content.length > 0 && (
                          <MessageToolbar
                            content={m.content}
                            onCopy={() => copyMessage(m.content)}
                            onNote={() => createNote(m.content)}
                            accent={ac.text}
                          />
                        )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-border/60 bg-card/40 px-3 py-2.5 sm:px-5">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <div className="relative flex-1">
              <textarea
                ref={taRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Message Aether…  (Enter to send, Shift+Enter for newline)"
                rows={1}
                disabled={waiting}
                className="os-scroll max-h-[132px] min-h-[38px] w-full resize-none rounded-xl border border-border/60 bg-background/60 px-3.5 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground/30 disabled:opacity-60"
                style={{ caretColor: ac.text }}
              />
            </div>
            <Button
              onClick={() => void send(input)}
              disabled={waiting || !input.trim()}
              size="icon"
              className="size-9 shrink-0 rounded-xl"
              style={{
                background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
                color: "#fff",
                borderColor: "transparent",
              }}
              title="Send"
            >
              {waiting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}

// ---------- Message toolbar ----------
function MessageToolbar({
  content,
  onCopy,
  onNote,
  accent,
}: {
  content: string
  onCopy: () => void
  onNote: () => void
  accent: string
}) {
  return (
    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 hover:opacity-100">
      <button
        onClick={onCopy}
        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
        title="Copy"
      >
        <Copy className="size-3" /> Copy
      </button>
      <button
        onClick={onNote}
        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
        title="Create a note from this response"
        style={{ color: accent }}
      >
        <StickyNote className="size-3" /> Note
      </button>
    </div>
  )
}

// ---------- Empty state ----------
function EmptyState({
  ac,
  onPick,
}: {
  ac: { from: string; to: string; text: string }
  onPick: (p: string) => void
}) {
  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-4 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="mb-4 grid size-16 place-items-center rounded-2xl shadow-lg"
        style={{
          background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
        }}
      >
        <Sparkles className="size-8 text-white" />
      </motion.div>
      <h2 className="text-lg font-semibold">How can I help today?</h2>
      <p className="mb-5 mt-1 text-[13px] text-muted-foreground">
        Ask anything, generate code, or pick a starter below.
      </p>
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => {
          const Icon = s.icon
          return (
            <button
              key={s.label}
              onClick={() => onPick(s.label)}
              className="group flex items-center gap-2.5 rounded-xl border border-border/60 bg-card/40 px-3.5 py-3 text-left text-[13px] transition-all hover:border-foreground/30 hover:bg-card"
            >
              <span
                className="grid size-7 shrink-0 place-items-center rounded-lg transition-transform group-hover:scale-110"
                style={{ background: ac.from + "22", color: ac.text }}
              >
                <Icon className="size-3.5" />
              </span>
              <span className="text-foreground/90">{s.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
