"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import {
  FileCode2,
  FilePlus2,
  FileText,
  Save,
  Sparkles,
  Loader2,
  Wand2,
  FileJson,
  Hash,
  X,
  PanelRightClose,
  PanelRightOpen,
  CircleDot,
  AlertCircle,
} from "lucide-react"
import { toast } from "sonner"
import ReactMarkdown from "react-markdown"
import type { Monaco, OnMount } from "@monaco-editor/react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { useOS, ACCENTS } from "@/lib/os/store"
import type { AppProps } from "@/lib/os/types"

/* Monaco — client-only dynamic import (CDN-loaded at runtime) */
const MonacoEditor = dynamic(
  () => import("@monaco-editor/react").then((m) => m.default),
  { ssr: false },
)

/* ------------------------------- Types ------------------------------------ */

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

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json() as Promise<T>
}

/* ------------------------- Language bookkeeping --------------------------- */

const LANGUAGES = [
  { id: "plaintext", label: "Plain Text" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "json", label: "JSON" },
  { id: "markdown", label: "Markdown" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "python", label: "Python" },
  { id: "bash", label: "Bash" },
  { id: "yaml", label: "YAML" },
] as const

function monacoLanguage(lang?: string | null): string {
  if (!lang) return "plaintext"
  const map: Record<string, string> = {
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    ts: "typescript",
    tsx: "typescript",
    md: "markdown",
    txt: "plaintext",
    sh: "bash",
    yml: "yaml",
  }
  return map[lang] ?? lang
}

function langIcon(lang?: string | null) {
  const l = (lang ?? "plaintext").toLowerCase()
  if (l === "json") return FileJson
  if (l === "markdown" || l === "md") return FileText
  if (l === "plaintext" || l === "txt") return FileText
  return FileCode2
}

function fileExt(name: string): string {
  const i = name.lastIndexOf(".")
  return i >= 0 ? name.slice(i + 1).toLowerCase() : ""
}

/* ------------------------------- Component -------------------------------- */

export function CodeEditor(props: AppProps) {
  const theme = useOS((s) => s.theme)
  const accent = useOS((s) => s.accent)
  const ac = ACCENTS[accent] ?? ACCENTS.cyan

  const [files, setFiles] = React.useState<VFile[]>([])
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [activeFileObj, setActiveFileObj] = React.useState<VFile | null>(null)
  const [loadingList, setLoadingList] = React.useState(true)
  const [loadingFile, setLoadingFile] = React.useState(false)
  const [listError, setListError] = React.useState<string | null>(null)

  // Editor content state
  const [content, setContent] = React.useState<string>("")
  const [language, setLanguage] = React.useState<string>("plaintext")
  const [savedContent, setSavedContent] = React.useState<string>("")
  const [savedLanguage, setSavedLanguage] = React.useState<string>("plaintext")
  const [saving, setSaving] = React.useState(false)
  const [creating, setCreating] = React.useState(false)

  // AI panel
  const [aiOpen, setAiOpen] = React.useState(false)
  const [explainLoading, setExplainLoading] = React.useState(false)
  const [explanation, setExplanation] = React.useState<string | null>(null)
  const [explainError, setExplainError] = React.useState<string | null>(null)
  const [genPrompt, setGenPrompt] = React.useState("")
  const [genLang, setGenLang] = React.useState<string>("javascript")
  const [genLoading, setGenLoading] = React.useState(false)
  const [genError, setGenError] = React.useState<string | null>(null)

  const editorRef = React.useRef<Parameters<OnMount>[0] | null>(null)
  const monacoRef = React.useRef<Monaco | null>(null)
  const initialLoadDoneRef = React.useRef(false)

  // Prefer the file object captured at load time (supports files outside the
  // root list, e.g. opened from a subfolder via the File Manager payload).
  const activeFile = activeFileObj ?? files.find((f) => f.id === activeId) ?? null
  const modified = content !== savedContent || language !== savedLanguage

  /* ------------------------------ Data loading ----------------------------- */

  const refreshFiles = React.useCallback(async () => {
    setLoadingList(true)
    setListError(null)
    try {
      const { files: fs } = await api<{ files: VFile[] }>(
        "/api/files?parentId=root",
      )
      const onlyFiles = fs.filter((f) => f.type === "file")
      setFiles(onlyFiles)
    } catch {
      setListError("Could not load files. The files API may be starting up.")
    } finally {
      setLoadingList(false)
    }
  }, [])

  React.useEffect(() => {
    void refreshFiles()
  }, [refreshFiles])

  const loadFile = React.useCallback(async (id: string) => {
    setLoadingFile(true)
    try {
      const { file } = await api<{ file: VFile }>(`/api/files/${id}`)
      const c = file.content ?? ""
      const lang = monacoLanguage(file.language)
      setContent(c)
      setSavedContent(c)
      setLanguage(lang)
      setSavedLanguage(lang)
      setActiveId(id)
      setActiveFileObj(file)
      setExplanation(null)
      setExplainError(null)
    } catch {
      toast.error("Failed to load file")
    } finally {
      setLoadingFile(false)
    }
  }, [])

  // React to a fileId passed via payload (File Manager "open in editor").
  // Fires on mount AND whenever the payload changes (single-instance reuse).
  React.useEffect(() => {
    const fid = props.payload?.fileId
    if (typeof fid !== "string" || fid === "") return
    if (fid === activeId) return
    void loadFile(fid)
  }, [props.payload, activeId, loadFile])

  // Default: auto-open the first file once the list arrives (only when no
  // explicit fileId was requested via payload).
  React.useEffect(() => {
    if (props.payload?.fileId) return
    if (initialLoadDoneRef.current) return
    if (loadingList) return
    if (files.length === 0) {
      initialLoadDoneRef.current = true
      return
    }
    initialLoadDoneRef.current = true
    void loadFile(files[0].id)
  }, [files, loadingList, loadFile, props.payload])

  /* -------------------------------- Saving --------------------------------- */

  const save = React.useCallback(async () => {
    if (!activeId) return
    if (!modified) return
    setSaving(true)
    try {
      const { file } = await api<{ file: VFile }>(`/api/files/${activeId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content, language }),
      })
      setSavedContent(file.content ?? "")
      setSavedLanguage(monacoLanguage(file.language))
      setActiveFileObj(file)
      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeId
            ? { ...f, name: file.name, language: file.language, content: file.content }
            : f,
        ),
      )
      toast.success("Saved", { description: file.name })
    } catch {
      toast.error("Save failed", { description: "Files API unavailable" })
    } finally {
      setSaving(false)
    }
  }, [activeId, content, language, modified])

  /* --------------------------- New file creation --------------------------- */

  const createNewFile = React.useCallback(async () => {
    const name = window.prompt("New file name", `untitled-${Date.now()}.js`)
    if (!name || !name.trim()) return
    const trimmed = name.trim()
    setCreating(true)
    try {
      const { file } = await api<{ file: VFile }>("/api/files", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          type: "file",
          content: "",
          language: monacoLanguage(fileExt(trimmed)),
        }),
      })
      setFiles((prev) => [...prev, file])
      await loadFile(file.id)
      toast.success("File created", { description: trimmed })
    } catch {
      toast.error("Could not create file")
    } finally {
      setCreating(false)
    }
  }, [loadFile])

  /* ----------------------------- Monaco wiring ----------------------------- */

  const onMount = React.useCallback<OnMount>((editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    // Ctrl+S / Cmd+S to save
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      void save()
    })
  }, [save])

  // Apply theme changes live
  React.useEffect(() => {
    const m = monacoRef.current
    if (!m) return
    m.editor.setTheme(theme === "dark" ? "vs-dark" : "vs")
  }, [theme])

  // Apply language changes live when picker changes (without affecting saved)
  React.useEffect(() => {
    const editor = editorRef.current
    const m = monacoRef.current
    if (!editor || !m) return
    const model = editor.getModel()
    if (!model) return
    m.editor.setModelLanguage(model, language)
  }, [language])

  /* ---------------------------- AI: Explain code --------------------------- */

  const explainCode = React.useCallback(async () => {
    if (!content.trim()) {
      toast.error("Nothing to explain", { description: "Open or write some code first." })
      return
    }
    setExplainLoading(true)
    setExplainError(null)
    setExplanation(null)
    try {
      const r = await api<{ explanation: string }>("/api/ai/explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: content, language }),
      })
      setExplanation(r.explanation)
    } catch {
      setExplainError("Failed to explain code. The AI API may be starting up.")
    } finally {
      setExplainLoading(false)
    }
  }, [content, language])

  /* --------------------------- AI: Generate code --------------------------- */

  const generateCode = React.useCallback(async () => {
    const p = genPrompt.trim()
    if (!p) {
      toast.error("Describe what to generate first")
      return
    }
    setGenLoading(true)
    setGenError(null)
    try {
      const r = await api<{ code: string }>("/api/ai/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: p, language: genLang }),
      })
      const editor = editorRef.current
      if (!editor) {
        toast.error("Editor not ready")
        return
      }
      const code = r.code ?? ""
      const sel = editor.getSelection()
      const position = editor.getPosition()
      if (sel && !sel.isEmpty()) {
        editor.executeEdits("aether-ai", [
          {
            range: sel,
            text: code,
            forceMoveMarkers: true,
          },
        ])
      } else if (position) {
        editor.executeEdits("aether-ai", [
          {
            range: new (monacoRef.current!.Range)(
              position.lineNumber,
              position.column,
              position.lineNumber,
              position.column,
            ),
            text: code,
            forceMoveMarkers: true,
          },
        ])
      } else {
        editor.setValue(editor.getValue() + code)
      }
      // Sync editor content into React state. We intentionally do NOT touch
      // savedContent — the file is now dirty on the server and the user
      // should hit Save to persist. The modified dot will show.
      setContent(editor.getValue())
      if (genLang !== language) setLanguage(genLang)
      toast.success("Code generated", { description: "Inserted at cursor." })
      setGenPrompt("")
    } catch {
      setGenError("Generation failed. The AI API may be starting up.")
    } finally {
      setGenLoading(false)
    }
  }, [genPrompt, genLang, language])

  /* ------------------------------- Render ---------------------------------- */

  const promptColor = ac.text

  return (
    <div className="flex h-full w-full bg-background text-foreground">
      {/* ------------------------------ Sidebar ------------------------------ */}
      <aside className="hidden sm:flex w-[220px] shrink-0 flex-col border-r bg-muted/30">
        <div className="flex items-center justify-between px-3 h-10 border-b">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Explorer
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={createNewFile}
            disabled={creating}
            title="New file"
          >
            {creating ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FilePlus2 className="size-3.5" />
            )}
          </Button>
        </div>
        <div className="os-scroll flex-1 overflow-y-auto py-1.5">
          {loadingList && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              Loading files…
            </div>
          )}
          {listError && (
            <div className="flex items-start gap-2 px-3 py-2 text-xs text-rose-500">
              <AlertCircle className="size-3.5 mt-0.5 shrink-0" />
              <span>{listError}</span>
            </div>
          )}
          {!loadingList && !listError && files.length === 0 && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              No files yet. Click <FilePlus2 className="inline size-3 align-text-bottom" /> to create one.
            </div>
          )}
          {files.map((f) => {
            const Icon = langIcon(f.language)
            const isActive = f.id === activeId
            const isDirty =
              isActive && (content !== savedContent || language !== savedLanguage)
            return (
              <button
                key={f.id}
                onClick={() => void loadFile(f.id)}
                className={cn(
                  "group flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] font-mono transition-colors",
                  isActive
                    ? "bg-accent/80 text-accent-foreground"
                    : "hover:bg-accent/40 text-foreground/85",
                )}
                title={f.name}
              >
                <Icon
                  className="size-3.5 shrink-0"
                  style={isActive ? { color: promptColor } : undefined}
                />
                <span className="truncate flex-1">{f.name}</span>
                {isDirty && (
                  <CircleDot
                    className="size-3 shrink-0"
                    style={{ color: promptColor }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </aside>

      {/* --------------------------- Main editor area ------------------------ */}
      <main className="flex flex-1 min-w-0 flex-col">
        {/* Tab bar */}
        <div className="flex items-center gap-2 h-11 px-2.5 border-b bg-muted/20 shrink-0">
          {activeFile ? (
            <>
              {React.createElement(langIcon(activeFile.language), {
                className: "size-4 shrink-0",
                style: { color: promptColor },
              })}
              <span className="text-sm font-medium truncate max-w-[40vw]">
                {activeFile.name}
              </span>
              {modified && (
                <CircleDot
                  className="size-3.5 shrink-0"
                  style={{ color: promptColor }}
                />
              )}

              {/* Language selector */}
              <Select
                value={language}
                onValueChange={(v) => setLanguage(v)}
              >
                <SelectTrigger
                  size="sm"
                  className="h-7 ml-1 px-2 py-0 text-xs gap-1.5 w-[130px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.id} value={l.id} className="text-xs">
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex-1" />

              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => setAiOpen((o) => !o)}
                title="Toggle AI panel"
              >
                {aiOpen ? (
                  <PanelRightClose className="size-3.5" />
                ) : (
                  <PanelRightOpen className="size-3.5" />
                )}
                <span className="hidden md:inline">AI</span>
              </Button>

              <Button
                size="sm"
                className="h-7 px-3 text-xs gap-1.5"
                disabled={saving || !modified}
                onClick={() => void save()}
              >
                {saving ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Save className="size-3" />
                )}
                Save
              </Button>
            </>
          ) : (
            <>
              <Hash className="size-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                No file open
              </span>
              <div className="flex-1" />
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => setAiOpen((o) => !o)}
              >
                {aiOpen ? (
                  <PanelRightClose className="size-3.5" />
                ) : (
                  <PanelRightOpen className="size-3.5" />
                )}
                <span className="hidden md:inline">AI</span>
              </Button>
              <Button
                size="sm"
                className="h-7 px-3 text-xs gap-1.5"
                onClick={createNewFile}
                disabled={creating}
              >
                {creating ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <FilePlus2 className="size-3" />
                )}
                New
              </Button>
            </>
          )}
        </div>

        {/* Editor + AI panel */}
        <div className="flex flex-1 min-h-0">
          <div className="flex-1 min-w-0 relative">
            {loadingFile && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Loading file…
                </div>
              </div>
            )}
            {!activeFile && !loadingFile && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center">
                <div
                  className="grid place-items-center size-16 rounded-2xl"
                  style={{
                    background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
                    color: "#fff",
                  }}
                >
                  <FileCode2 className="size-7" />
                </div>
                <div>
                  <div className="text-lg font-semibold">
                    Welcome to the Aether Code Editor
                  </div>
                  <div className="text-sm text-muted-foreground mt-1 max-w-sm">
                    Create a new file or pick one from the sidebar to start
                    editing. Press <kbd className="px-1.5 py-0.5 rounded bg-muted text-xs font-mono">Ctrl/⌘ + S</kbd> to save.
                  </div>
                </div>
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={createNewFile}
                  disabled={creating}
                  style={{
                    background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
                    color: "#fff",
                    border: "none",
                  }}
                >
                  {creating ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <FilePlus2 className="size-4" />
                  )}
                  New file
                </Button>
              </div>
            )}
            {activeFile && (
              <MonacoEditor
                height="100%"
                width="100%"
                language={language}
                value={content}
                theme={theme === "dark" ? "vs-dark" : "vs"}
                onMount={onMount}
                onChange={(v) => setContent(v ?? "")}
                loading={
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading editor…
                  </div>
                }
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  fontFamily:
                    "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
                  fontLigatures: true,
                  lineNumbers: "on",
                  smoothScrolling: true,
                  cursorBlinking: "smooth",
                  cursorSmoothCaretAnimation: "on",
                  roundedSelection: true,
                  scrollBeyondLastLine: false,
                  padding: { top: 12, bottom: 12 },
                  tabSize: 2,
                  automaticLayout: true,
                  wordWrap: "on",
                  renderLineHighlight: "all",
                }}
              />
            )}
          </div>

          {/* ----------------------------- AI panel --------------------------- */}
          {aiOpen && (
            <aside className="w-[320px] shrink-0 border-l bg-muted/20 flex flex-col">
              <div className="flex items-center gap-2 h-11 px-3 border-b shrink-0">
                <div
                  className="grid place-items-center size-6 rounded-md"
                  style={{
                    background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
                    color: "#fff",
                  }}
                >
                  <Sparkles className="size-3.5" />
                </div>
                <span className="text-sm font-semibold">Aether AI</span>
                <div className="flex-1" />
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => setAiOpen(false)}
                  title="Close panel"
                >
                  <X className="size-3.5" />
                </Button>
              </div>

              <div className="os-scroll flex-1 overflow-y-auto p-3 space-y-4">
                {/* Explain */}
                <section className="rounded-lg border bg-background/60 p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Wand2
                      className="size-3.5"
                      style={{ color: promptColor }}
                    />
                    <h3 className="text-xs font-semibold uppercase tracking-wider">
                      Explain code
                    </h3>
                  </div>
                  <p className="text-[11px] text-muted-foreground mb-2">
                    Get a plain-language walkthrough of the current file.
                  </p>
                  <Button
                    size="sm"
                    className="w-full h-7 text-xs gap-1.5"
                    disabled={explainLoading || !activeFile}
                    onClick={() => void explainCode()}
                    style={{
                      background: `linear-gradient(135deg, ${ac.from}, ${ac.to})`,
                      color: "#fff",
                      border: "none",
                    }}
                  >
                    {explainLoading ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Sparkles className="size-3" />
                    )}
                    {explainLoading ? "Thinking…" : "Explain"}
                  </Button>

                  {explainError && (
                    <div className="mt-2 text-[11px] text-rose-500 flex items-start gap-1.5">
                      <AlertCircle className="size-3 mt-0.5 shrink-0" />
                      <span>{explainError}</span>
                    </div>
                  )}
                  {explainLoading && !explanation && (
                    <div className="mt-3 space-y-1.5">
                      {[90, 75, 85, 60, 70].map((w, i) => (
                        <div
                          key={i}
                          className="h-2 rounded bg-muted animate-pulse"
                          style={{ width: `${w}%` }}
                        />
                      ))}
                    </div>
                  )}
                  {explanation && (
                    <div className="os-prose mt-2 rounded-md bg-muted/40 p-2.5 text-foreground/90 max-h-[260px] overflow-y-auto os-scroll">
                      <ReactMarkdown>{explanation}</ReactMarkdown>
                    </div>
                  )}
                </section>

                {/* Generate */}
                <section className="rounded-lg border bg-background/60 p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <FileCode2
                      className="size-3.5"
                      style={{ color: promptColor }}
                    />
                    <h3 className="text-xs font-semibold uppercase tracking-wider">
                      Generate code
                    </h3>
                  </div>
                  <Textarea
                    rows={3}
                    value={genPrompt}
                    onChange={(e) => setGenPrompt(e.target.value)}
                    placeholder="e.g. a debounce hook in React"
                    className="text-xs font-mono resize-none min-h-[64px]"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <Select value={genLang} onValueChange={setGenLang}>
                      <SelectTrigger
                        size="sm"
                        className="h-7 px-2 text-xs gap-1.5 flex-1"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGES.map((l) => (
                          <SelectItem
                            key={l.id}
                            value={l.id}
                            className="text-xs"
                          >
                            {l.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      className="h-7 px-3 text-xs gap-1.5"
                      disabled={genLoading || !genPrompt.trim()}
                      onClick={() => void generateCode()}
                    >
                      {genLoading ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Sparkles className="size-3" />
                      )}
                      Generate
                    </Button>
                  </div>
                  {genError && (
                    <div className="mt-2 text-[11px] text-rose-500 flex items-start gap-1.5">
                      <AlertCircle className="size-3 mt-0.5 shrink-0" />
                      <span>{genError}</span>
                    </div>
                  )}
                </section>
              </div>
            </aside>
          )}
        </div>
      </main>
    </div>
  )
}
