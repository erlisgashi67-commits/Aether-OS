"use client"

import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  Folder,
  FolderPlus,
  FilePlus2,
  FileText,
  FileCode,
  FileJson,
  File as FileIcon,
  Home,
  Search,
  Loader2,
  ChevronRight,
  Pencil,
  Trash2,
  FolderOpen,
  LayoutGrid,
  List as ListIcon,
  HardDrive,
  MoreHorizontal,
  ArrowUp,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { AppProps } from "@/lib/os/types"
import { useOS, ACCENTS } from "@/lib/os/store"
import { getApp } from "@/lib/os/registry"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface VFile {
  id: string
  name: string
  type: string // "file" | "folder"
  parentId: string | null
  content: string | null
  language: string | null
  createdAt: string
  updatedAt: string
}

interface Crumb {
  id: string | null
  name: string
}

type FileKind = "text" | "markdown" | "javascript" | "typescript" | "json"

const KIND_OPTIONS: { value: FileKind; label: string; language: string; ext: string }[] = [
  { value: "text", label: "Text", language: "txt", ext: "txt" },
  { value: "markdown", label: "Markdown", language: "md", ext: "md" },
  { value: "javascript", label: "JavaScript", language: "js", ext: "js" },
  { value: "typescript", label: "TypeScript", language: "ts", ext: "ts" },
  { value: "json", label: "JSON", language: "json", ext: "json" },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) {
    let msg = "request failed"
    try {
      const j = await r.json()
      if (j?.error) msg = j.error
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  if (r.status === 204) return undefined as unknown as T
  return r.json()
}

function parentParam(id: string | null): string {
  return id ?? "root"
}

function fileIconFor(file: VFile): React.ComponentType<{ className?: string }> {
  if (file.type === "folder") return Folder
  const lang = (file.language ?? "").toLowerCase()
  const ext = file.name.split(".").pop()?.toLowerCase() ?? ""
  if (lang === "json" || ext === "json") return FileJson
  if (["js", "ts", "jsx", "tsx"].includes(lang) || ["js", "ts", "jsx", "tsx"].includes(ext))
    return FileCode
  if (["md", "txt", "rtf"].includes(lang) || ["md", "txt", "rtf"].includes(ext))
    return FileText
  return FileIcon
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    const now = new Date()
    const sameDay = d.toDateString() === now.toDateString()
    if (sameDay) {
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric" })
  } catch {
    return ""
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function FileManager(_: AppProps) {
  const qc = useQueryClient()
  const openApp = useOS((s) => s.openApp)
  const notify = useOS((s) => s.notify)
  const accent = useOS((s) => s.accent)
  const ac = ACCENTS[accent]

  // Navigation state
  const [path, setPath] = React.useState<Crumb[]>([{ id: null, name: "Home" }])
  const currentParentId = path[path.length - 1].id

  // UI state
  const [view, setView] = React.useState<"grid" | "list">("grid")
  const [search, setSearch] = React.useState("")
  const [renaming, setRenaming] = React.useState<VFile | null>(null)
  const [deleting, setDeleting] = React.useState<VFile | null>(null)
  const [newFileOpen, setNewFileOpen] = React.useState(false)
  const [newFolderOpen, setNewFolderOpen] = React.useState(false)

  // ----- Queries -----
  const filesQuery = useQuery({
    queryKey: ["files", currentParentId ?? "root"],
    queryFn: () =>
      api<{ files: VFile[] }>(
        `/api/files?parentId=${encodeURIComponent(parentParam(currentParentId))}`,
      ),
  })

  // Root listing used by the sidebar quick-links.
  const rootQuery = useQuery({
    queryKey: ["files", "root"],
    queryFn: () => api<{ files: VFile[] }>(`/api/files?parentId=root`),
  })

  const rootFolders = (rootQuery.data?.files ?? []).filter(
    (f) => f.type === "folder",
  )
  const rootCount = rootQuery.data?.files?.length ?? 0

  const files = filesQuery.data?.files ?? []
  const filtered = search.trim()
    ? files.filter((f) =>
        f.name.toLowerCase().includes(search.trim().toLowerCase()),
      )
    : files

  // ----- Mutations -----
  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["files"] })
  }

  const createMut = useMutation({
    mutationFn: (vars: {
      name: string
      type: "file" | "folder"
      parentId?: string | null
      content?: string
      language?: string
    }) =>
      api<{ file: VFile }>("/api/files", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(vars),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll()
      const label = vars.type === "folder" ? "Folder" : "File"
      toast.success(`${label} created`, { description: vars.name })
      notify({ title: `${label} created`, body: vars.name, appId: "file-manager" })
    },
    onError: (e: Error) => {
      toast.error("Failed to create", { description: e.message })
    },
  })

  const renameMut = useMutation({
    mutationFn: (vars: { id: string; name: string }) =>
      api<{ file: VFile }>(`/api/files/${vars.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: vars.name }),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll()
      toast.success("Renamed", { description: vars.name })
    },
    onError: (e: Error) => {
      toast.error("Failed to rename", { description: e.message })
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      api<{ ok: true }>(`/api/files/${id}`, { method: "DELETE" }),
    onSuccess: (_res, id) => {
      invalidateAll()
      // If we deleted a folder that is in our current path, climb back up.
      setPath((p) => {
        if (p.some((c) => c.id === id)) {
          const idx = p.findIndex((c) => c.id === id)
          if (idx === -1) return p
          return p.slice(0, Math.max(1, idx))
        }
        return p
      })
      toast.success("Deleted")
      notify({ title: "Item deleted", body: "Moved to trash (just kidding — gone forever).", appId: "file-manager" })
    },
    onError: (e: Error) => {
      toast.error("Failed to delete", { description: e.message })
    },
  })

  // ----- Navigation -----
  const navigateTo = (crumb: Crumb) => {
    setPath((p) => {
      const idx = p.findIndex((c) => c.id === crumb.id)
      if (idx !== -1) return p.slice(0, idx + 1)
      return [...p, crumb]
    })
    setSearch("")
  }

  const enterFolder = (folder: VFile) => {
    setPath((p) => [...p, { id: folder.id, name: folder.name }])
    setSearch("")
  }

  const goUp = () => {
    if (path.length > 1) {
      setPath((p) => p.slice(0, p.length - 1))
      setSearch("")
    }
  }

  // ----- Open file in Code Editor -----
  const openFile = (file: VFile) => {
    const ce = getApp("code-editor")
    if (ce) {
      openApp(ce, { fileId: file.id })
    } else {
      toast.error("Code Editor not available")
    }
  }

  const handleDoubleClick = (file: VFile) => {
    if (file.type === "folder") enterFolder(file)
    else openFile(file)
  }

  // ----- Render helpers -----
  const accentStyle: React.CSSProperties = {
    color: ac.text,
  }
  const folderGradientStyle: React.CSSProperties = {
    background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
  }

  const renderIcon = (file: VFile, size: "lg" | "sm" = "lg") => {
    const Icon = fileIconFor(file)
    const dim = size === "lg" ? "size-9" : "size-4"
    if (file.type === "folder") {
      return (
        <div
          className={cn(
            "grid place-items-center rounded-xl text-white shadow-sm",
            size === "lg" ? "size-12" : "size-7",
          )}
          style={folderGradientStyle}
        >
          <Folder className={size === "lg" ? "size-6" : "size-4"} />
        </div>
      )
    }
    return (
      <div
        className={cn(
          "grid place-items-center rounded-xl bg-muted/60",
          size === "lg" ? "size-12" : "size-7",
        )}
      >
        <Icon className={cn(dim, "text-muted-foreground")} />
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  return (
    <div className="flex h-full w-full overflow-hidden bg-background text-foreground">
      {/* ===================== Sidebar ===================== */}
      <aside className="flex w-[180px] shrink-0 flex-col border-r border-border/60 bg-muted/20">
        <div className="flex items-center gap-2 px-3 pt-3 pb-2">
          <div
            className="grid size-7 place-items-center rounded-md text-white shadow-sm"
            style={folderGradientStyle}
          >
            <Folder className="size-4" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[13px] font-semibold">Files</span>
            <span className="text-[10px] text-muted-foreground">Aether OS</span>
          </div>
        </div>

        {/* New button group */}
        <div className="px-2.5 pb-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="w-full" style={accentStyle}>
                <FilePlus2 className="size-4" style={accentStyle} />
                <span style={{ color: "#fff" }}>New</span>
                <MoreHorizontal className="ml-auto size-3.5" style={{ color: "#fff" }} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[164px]">
              <DropdownMenuItem onClick={() => setNewFolderOpen(true)}>
                <FolderPlus className="size-4" /> New Folder
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setNewFileOpen(true)}>
                <FilePlus2 className="size-4" /> New File
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Locations */}
        <div className="px-2.5 pb-1 pt-1">
          <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Locations
          </div>
          <button
            onClick={() => navigateTo({ id: null, name: "Home" })}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors",
              currentParentId === null
                ? "bg-foreground/10 font-medium"
                : "hover:bg-foreground/5",
            )}
          >
            <Home className="size-4" style={accentStyle} />
            Home
          </button>

          <div className="os-scroll mt-0.5 max-h-64 overflow-y-auto pr-0.5">
            {rootFolders.map((f) => {
              const active = currentParentId === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => navigateTo({ id: f.id, name: f.name })}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors",
                    active
                      ? "bg-foreground/10 font-medium"
                      : "hover:bg-foreground/5",
                  )}
                >
                  <Folder className="size-4 shrink-0" style={accentStyle} />
                  <span className="truncate">{f.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Storage indicator */}
        <div className="mt-auto border-t border-border/60 p-3">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <HardDrive className="size-3.5" />
            <span>Storage</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, Math.max(6, rootCount * 4))}%`,
                background: `linear-gradient(90deg, ${ac.from}, ${ac.to})`,
              }}
            />
          </div>
          <div className="mt-1.5 text-[10px] text-muted-foreground">
            {rootCount} item{rootCount === 1 ? "" : "s"} at root
          </div>
        </div>
      </aside>

      {/* ===================== Main ===================== */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2">
          {/* Breadcrumb */}
          <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
            <button
              onClick={goUp}
              disabled={path.length <= 1}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 disabled:opacity-30"
              title="Up"
            >
              <ArrowUp className="size-4" />
            </button>
            <div className="flex items-center gap-0.5">
              {path.map((c, i) => {
                const isLast = i === path.length - 1
                return (
                  <React.Fragment key={`${c.id ?? "root"}-${i}`}>
                    {i > 0 && (
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                    )}
                    <button
                      onClick={() => navigateTo(c)}
                      className={cn(
                        "shrink-0 rounded-md px-1.5 py-1 text-[13px] transition-colors",
                        isLast
                          ? "font-medium"
                          : "text-muted-foreground hover:bg-foreground/10",
                      )}
                      style={isLast ? accentStyle : undefined}
                    >
                      {c.name}
                    </button>
                  </React.Fragment>
                )
              })}
            </div>
          </div>

          {/* Search */}
          <div className="relative w-44 shrink-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search this folder"
              className="h-8 pl-8 text-[13px]"
            />
          </div>

          {/* View toggle */}
          <div className="flex shrink-0 items-center rounded-md border border-border/60 p-0.5">
            <button
              onClick={() => setView("grid")}
              className={cn(
                "grid size-6 place-items-center rounded transition-colors",
                view === "grid"
                  ? "bg-foreground/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="Grid view"
            >
              <LayoutGrid className="size-3.5" />
            </button>
            <button
              onClick={() => setView("list")}
              className={cn(
                "grid size-6 place-items-center rounded transition-colors",
                view === "list"
                  ? "bg-foreground/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="List view"
            >
              <ListIcon className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="relative flex-1 overflow-hidden">
          {filesQuery.isLoading ? (
            <div className="grid h-full place-items-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : filesQuery.isError ? (
            <div className="grid h-full place-items-center px-6 text-center">
              <div>
                <div className="mx-auto mb-2 grid size-10 place-items-center rounded-full bg-destructive/10 text-destructive">
                  <Trash2 className="size-5" />
                </div>
                <p className="text-sm font-medium">Couldn&apos;t load files</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(filesQuery.error as Error)?.message ?? "Unknown error"}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => filesQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              hasSearch={!!search.trim()}
              onNewFile={() => setNewFileOpen(true)}
              onNewFolder={() => setNewFolderOpen(true)}
              onClearSearch={() => setSearch("")}
            />
          ) : view === "grid" ? (
            <GridItems
              files={filtered}
              onOpen={handleDoubleClick}
              onRename={setRenaming}
              onDelete={setDeleting}
              renderIcon={renderIcon}
              onContextNewFile={() => setNewFileOpen(true)}
              onContextNewFolder={() => setNewFolderOpen(true)}
            />
          ) : (
            <ListItems
              files={filtered}
              onOpen={handleDoubleClick}
              onRename={setRenaming}
              onDelete={setDeleting}
              renderIcon={renderIcon}
              onContextNewFile={() => setNewFileOpen(true)}
              onContextNewFolder={() => setNewFolderOpen(true)}
            />
          )}
        </div>

        {/* Status bar */}
        <div className="flex items-center justify-between border-t border-border/60 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span>
            {filtered.length} item{filtered.length === 1 ? "" : "s"}
            {search.trim() ? ` (filtered from ${files.length})` : ""}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-1.5 rounded-full"
              style={{ background: ac.from }}
            />
            {ac.name} accent
          </span>
        </div>
      </main>

      {/* ===================== Dialogs ===================== */}
      <NewFolderDialog
        open={newFolderOpen}
        onOpenChange={setNewFolderOpen}
        parentId={currentParentId}
        isPending={createMut.isPending}
        onSubmit={(name) => {
          createMut.mutate(
            { name, type: "folder", parentId: currentParentId },
            { onSuccess: () => setNewFolderOpen(false) },
          )
        }}
      />

      <NewFileDialog
        open={newFileOpen}
        onOpenChange={setNewFileOpen}
        parentId={currentParentId}
        isPending={createMut.isPending}
        onSubmit={(name, language) => {
          createMut.mutate(
            { name, type: "file", parentId: currentParentId, language },
            { onSuccess: () => setNewFileOpen(false) },
          )
        }}
      />

      <RenameDialog
        target={renaming}
        onOpenChange={(open) => !open && setRenaming(null)}
        isPending={renameMut.isPending}
        onSubmit={(name) => {
          if (!renaming) return
          renameMut.mutate(
            { id: renaming.id, name },
            {
              onSuccess: () => {
                setRenaming(null)
              },
            },
          )
        }}
      />

      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {deleting?.type === "folder" ? "folder" : "file"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.type === "folder" ? (
                <>
                  This will permanently delete <b>{deleting?.name}</b> and{" "}
                  <b>all of its contents</b>. This action cannot be undone.
                </>
              ) : (
                <>
                  This will permanently delete <b>{deleting?.name}</b>. This
                  action cannot be undone.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={deleteMut.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (!deleting) return
                deleteMut.mutate(deleting.id, {
                  onSuccess: () => setDeleting(null),
                })
              }}
            >
              {deleteMut.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
function EmptyState({
  hasSearch,
  onNewFile,
  onNewFolder,
  onClearSearch,
}: {
  hasSearch: boolean
  onNewFile: () => void
  onNewFolder: () => void
  onClearSearch: () => void
}) {
  return (
    <div className="grid h-full place-items-center px-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center"
      >
        <div className="grid size-14 place-items-center rounded-2xl bg-muted/60 text-muted-foreground">
          {hasSearch ? <Search className="size-6" /> : <FolderOpen className="size-6" />}
        </div>
        <p className="mt-3 text-sm font-medium">
          {hasSearch ? "No matches" : "This folder is empty"}
        </p>
        <p className="mt-1 max-w-xs text-xs text-muted-foreground">
          {hasSearch
            ? "Try a different search term."
            : "Create a new file or folder to get started."}
        </p>
        <div className="mt-4 flex gap-2">
          {hasSearch ? (
            <Button size="sm" variant="outline" onClick={onClearSearch}>
              Clear search
            </Button>
          ) : (
            <>
              <Button size="sm" onClick={onNewFile}>
                <FilePlus2 className="size-4" /> Create file
              </Button>
              <Button size="sm" variant="outline" onClick={onNewFolder}>
                <FolderPlus className="size-4" /> New folder
              </Button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Grid items
// ---------------------------------------------------------------------------
function GridItems({
  files,
  onOpen,
  onRename,
  onDelete,
  renderIcon,
  onContextNewFile,
  onContextNewFolder,
}: {
  files: VFile[]
  onOpen: (f: VFile) => void
  onRename: (f: VFile) => void
  onDelete: (f: VFile) => void
  renderIcon: (f: VFile, size?: "lg" | "sm") => React.ReactNode
  onContextNewFile: () => void
  onContextNewFolder: () => void
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div className="os-scroll h-full overflow-y-auto p-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {files.map((f) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.12 }}
              >
                <FileCard
                  file={f}
                  onOpen={onOpen}
                  onRename={onRename}
                  onDelete={onDelete}
                  renderIcon={renderIcon}
                />
              </motion.div>
            ))}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={onContextNewFolder}>
          <FolderPlus className="size-4" /> New Folder
        </ContextMenuItem>
        <ContextMenuItem onClick={onContextNewFile}>
          <FilePlus2 className="size-4" /> New File
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

function FileCard({
  file,
  onOpen,
  onRename,
  onDelete,
  renderIcon,
}: {
  file: VFile
  onOpen: (f: VFile) => void
  onRename: (f: VFile) => void
  onDelete: (f: VFile) => void
  renderIcon: (f: VFile, size?: "lg" | "sm") => React.ReactNode
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          onDoubleClick={() => onOpen(file)}
          className="group flex w-full flex-col items-center gap-2 rounded-xl border border-border/40 bg-card/60 p-3 text-center backdrop-blur-sm transition-all hover:border-border hover:bg-accent/40 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {renderIcon(file, "lg")}
          <div className="w-full">
            <div className="line-clamp-2 break-words text-[12px] font-medium leading-tight">
              {file.name}
            </div>
            <div className="mt-0.5 text-[10px] text-muted-foreground">
              {formatDate(file.updatedAt)}
            </div>
          </div>
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onOpen(file)}>
          <FolderOpen className="size-4" /> Open
        </ContextMenuItem>
        <ContextMenuItem onClick={() => onRename(file)}>
          <Pencil className="size-4" /> Rename
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          variant="destructive"
          onClick={() => onDelete(file)}
        >
          <Trash2 className="size-4" /> Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

// ---------------------------------------------------------------------------
// List items
// ---------------------------------------------------------------------------
function ListItems({
  files,
  onOpen,
  onRename,
  onDelete,
  renderIcon,
  onContextNewFile,
  onContextNewFolder,
}: {
  files: VFile[]
  onOpen: (f: VFile) => void
  onRename: (f: VFile) => void
  onDelete: (f: VFile) => void
  renderIcon: (f: VFile, size?: "lg" | "sm") => React.ReactNode
  onContextNewFile: () => void
  onContextNewFolder: () => void
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div className="os-scroll h-full overflow-y-auto p-2">
          <div className="flex flex-col gap-0.5">
            {files.map((f) => (
              <ContextMenu key={f.id}>
                <ContextMenuTrigger asChild>
                  <button
                    onDoubleClick={() => onOpen(f)}
                    className="group flex items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {renderIcon(f, "sm")}
                    <span className="flex-1 truncate text-[13px] font-medium">
                      {f.name}
                    </span>
                    <span className="hidden text-[11px] text-muted-foreground sm:block">
                      {f.type === "folder" ? "Folder" : (f.language ?? "file").toUpperCase()}
                    </span>
                    <span className="w-16 shrink-0 text-right text-[11px] text-muted-foreground">
                      {formatDate(f.updatedAt)}
                    </span>
                  </button>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuItem onClick={() => onOpen(f)}>
                    <FolderOpen className="size-4" /> Open
                  </ContextMenuItem>
                  <ContextMenuItem onClick={() => onRename(f)}>
                    <Pencil className="size-4" /> Rename
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    variant="destructive"
                    onClick={() => onDelete(f)}
                  >
                    <Trash2 className="size-4" /> Delete
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            ))}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={onContextNewFolder}>
          <FolderPlus className="size-4" /> New Folder
        </ContextMenuItem>
        <ContextMenuItem onClick={onContextNewFile}>
          <FilePlus2 className="size-4" /> New File
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

// ---------------------------------------------------------------------------
// New Folder dialog
// ---------------------------------------------------------------------------
function NewFolderDialog({
  open,
  onOpenChange,
  parentId,
  isPending,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  parentId: string | null
  isPending: boolean
  onSubmit: (name: string) => void
}) {
  const [name, setName] = React.useState("New Folder")
  React.useEffect(() => {
    if (open) setName("New Folder")
  }, [open])

  const submit = () => {
    const n = name.trim()
    if (!n) return
    onSubmit(n)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>New Folder</DialogTitle>
          <DialogDescription>
            Create a folder{parentId ? " in the current location" : " at the root"}.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Folder name"
            className="text-sm"
            onFocus={(e) => e.currentTarget.select()}
          />
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !name.trim()}>
              {isPending ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// New File dialog
// ---------------------------------------------------------------------------
function NewFileDialog({
  open,
  onOpenChange,
  parentId,
  isPending,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  parentId: string | null
  isPending: boolean
  onSubmit: (name: string, language: string) => void
}) {
  const [kind, setKind] = React.useState<FileKind>("text")
  const [name, setName] = React.useState("untitled")

  React.useEffect(() => {
    if (open) {
      setKind("text")
      setName("untitled")
    }
  }, [open])

  // Keep the name's extension in sync with the chosen kind (only auto-fix
  // when the user hasn't typed a custom extension).
  React.useEffect(() => {
    const opt = KIND_OPTIONS.find((o) => o.value === kind)!
    setName((prev) => {
      const base = prev.replace(/\.[^.]+$/, "") || "untitled"
      return `${base}.${opt.ext}`
    })
  }, [kind])

  const submit = () => {
    const n = name.trim()
    if (!n) return
    const opt = KIND_OPTIONS.find((o) => o.value === kind)!
    onSubmit(n, opt.language)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>New File</DialogTitle>
          <DialogDescription>
            Create a file{parentId ? " in the current location" : " at the root"}.
            Double-click it afterwards to edit.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-muted-foreground">
              Type
            </label>
            <Select value={kind} onValueChange={(v) => setKind(v as FileKind)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KIND_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label} (.{o.ext})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-muted-foreground">
              Name
            </label>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="filename.ext"
              className="text-sm"
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !name.trim()}>
              {isPending ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Rename dialog
// ---------------------------------------------------------------------------
function RenameDialog({
  target,
  onOpenChange,
  isPending,
  onSubmit,
}: {
  target: VFile | null
  onOpenChange: (v: boolean) => void
  isPending: boolean
  onSubmit: (name: string) => void
}) {
  const [name, setName] = React.useState("")
  React.useEffect(() => {
    if (target) setName(target.name)
  }, [target])

  const submit = () => {
    const n = name.trim()
    if (!n || !target) return
    onSubmit(n)
  }

  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            Rename {target?.type === "folder" ? "folder" : "file"}
          </DialogTitle>
          <DialogDescription>
            Enter a new name for <b>{target?.name}</b>.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="text-sm"
            onFocus={(e) => e.currentTarget.select()}
          />
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || !name.trim() || name.trim() === target?.name}
            >
              {isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
