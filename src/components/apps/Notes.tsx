"use client"

import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, Trash2, Pin, Search, FileText, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { AppProps } from "@/lib/os/types"

interface Note {
  id: string
  title: string
  content: string
  color: string
  pinned: boolean
  createdAt: string
  updatedAt: string
}

const COLORS: Record<string, string> = {
  default: "transparent",
  violet: "rgba(139,92,246,0.12)",
  rose: "rgba(244,63,94,0.12)",
  amber: "rgba(245,158,11,0.12)",
  emerald: "rgba(16,185,129,0.12)",
  cyan: "rgba(6,182,212,0.12)",
}

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) throw new Error("request failed")
  return r.json()
}

export function Notes(_: AppProps) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["notes"],
    queryFn: () => api<{ notes: Note[] }>("/api/notes"),
  })
  const notes = data?.notes ?? []
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState("")
  const active = notes.find((n) => n.id === activeId) ?? null

  React.useEffect(() => {
    if (!activeId && notes.length > 0) setActiveId(notes[0].id)
  }, [notes, activeId])

  const createMut = useMutation({
    mutationFn: () =>
      api<{ note: Note }>("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "New note", content: "" }),
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["notes"] })
      setActiveId(res.note.id)
    },
  })

  const updateMut = useMutation({
    mutationFn: (vars: Partial<Note>) =>
      api<{ note: Note }>(`/api/notes?id=${activeId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(vars),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notes"] }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      api(`/api/notes?id=${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["notes"] })
      if (activeId === id) setActiveId(null)
    },
  })

  const filtered = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(query.toLowerCase()) ||
      n.content.toLowerCase().includes(query.toLowerCase()),
  )

  // Debounced auto-save
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const onEdit = (vars: Partial<Note>) => {
    if (!activeId) return
    // optimistic update
    qc.setQueryData<{ notes: Note[] }>(["notes"], (old) => {
      if (!old) return old
      return {
        notes: old.notes.map((n) =>
          n.id === activeId ? { ...n, ...vars } : n,
        ),
      }
    })
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => updateMut.mutate(vars), 500)
  }

  return (
    <div className="flex h-full bg-card">
      {/* Sidebar */}
      <div className="flex w-60 shrink-0 flex-col border-r border-border/60 bg-muted/20">
        <div className="p-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes"
              className="h-8 pl-8 text-[13px]"
            />
          </div>
          <Button
            onClick={() => createMut.mutate()}
            size="sm"
            className="mt-2 w-full"
            disabled={createMut.isPending}
          >
            <Plus className="size-4" /> New note
          </Button>
        </div>
        <div className="os-scroll flex-1 overflow-y-auto px-1.5 pb-2">
          {isLoading ? (
            <div className="grid place-items-center py-8">
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-[12px] text-muted-foreground">
              No notes yet.
            </div>
          ) : (
            filtered.map((n) => (
              <button
                key={n.id}
                onClick={() => setActiveId(n.id)}
                className={cn(
                  "group relative mb-1 flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                  activeId === n.id
                    ? "bg-foreground/10"
                    : "hover:bg-foreground/5",
                )}
                style={{
                  borderLeft: `3px solid ${
                    n.color !== "default" ? COLORS[n.color] : "transparent"
                  }`,
                }}
              >
                <div className="flex items-center gap-1.5">
                  {n.pinned && <Pin className="size-3 shrink-0 text-amber-500" />}
                  <span className="line-clamp-1 text-[13px] font-medium">
                    {n.title || "Untitled"}
                  </span>
                </div>
                <span className="line-clamp-1 text-[11px] text-muted-foreground">
                  {n.content.slice(0, 60) || "Empty note"}
                </span>
                <span className="text-[10px] text-muted-foreground/70">
                  {new Date(n.updatedAt).toLocaleDateString()}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="flex flex-1 flex-col">
        {active ? (
          <>
            <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
              <input
                value={active.title}
                onChange={(e) => onEdit({ title: e.target.value })}
                placeholder="Title"
                className="flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground"
              />
              <div className="flex items-center gap-0.5">
                {Object.entries(COLORS).map(([key, val]) => (
                  <button
                    key={key}
                    onClick={() => onEdit({ color: key })}
                    className={cn(
                      "size-4 rounded-full border transition-transform hover:scale-125",
                      active.color === key
                        ? "border-foreground ring-1 ring-foreground/30"
                        : "border-border",
                    )}
                    style={{
                      background:
                        key === "default"
                          ? "repeating-linear-gradient(45deg,#ccc,#ccc 2px,transparent 2px,transparent 4px)"
                          : val,
                    }}
                    title={key}
                  />
                ))}
              </div>
              <button
                onClick={() => onEdit({ pinned: !active.pinned })}
                className={cn(
                  "grid size-7 place-items-center rounded-md transition-colors hover:bg-foreground/10",
                  active.pinned ? "text-amber-500" : "text-muted-foreground",
                )}
                title="Pin"
              >
                <Pin className="size-3.5" />
              </button>
              <button
                onClick={() => deleteMut.mutate(active.id)}
                className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                title="Delete"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
            <textarea
              value={active.content}
              onChange={(e) => onEdit({ content: e.target.value })}
              placeholder="Start writing… (Markdown supported)"
              className="os-scroll flex-1 resize-none bg-transparent p-4 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-center justify-between border-t border-border/60 px-3 py-1.5 text-[10px] text-muted-foreground">
              <span>{active.content.length} chars · {active.content.split(/\s+/).filter(Boolean).length} words</span>
              <span>
                {updateMut.isPending
                  ? "Saving…"
                  : `Saved · ${new Date(active.updatedAt).toLocaleTimeString()}`}
              </span>
            </div>
          </>
        ) : (
          <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
            <div>
              <FileText className="mx-auto mb-2 size-8 opacity-40" />
              Select or create a note
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
