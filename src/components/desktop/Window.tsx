"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { Minus, Square, X, Copy } from "lucide-react"
import { useOS } from "@/lib/os/store"
import { TASKBAR_HEIGHT } from "@/lib/os/constants"
import type { WindowState } from "@/lib/os/types"
import { cn } from "@/lib/utils"

type ResizeDir =
  | "n"
  | "s"
  | "e"
  | "w"
  | "ne"
  | "nw"
  | "se"
  | "sw"

interface DragState {
  startX: number
  startY: number
  origX: number
  origY: number
  origW: number
  origH: number
  dir: ResizeDir | "move"
}

const MIN_W = 320
const MIN_H = 220

export function OSWindow({ win }: { win: WindowState }) {
  const focusWindow = useOS((s) => s.focusWindow)
  const closeWindow = useOS((s) => s.closeWindow)
  const minimizeWindow = useOS((s) => s.minimizeWindow)
  const toggleMaximize = useOS((s) => s.toggleMaximize)
  const setWindowBounds = useOS((s) => s.setWindowBounds)
  const activeId = useOS((s) => s.activeWindowId)
  const active = activeId === win.id

  const dragRef = React.useRef<DragState | null>(null)
  const [dragging, setDragging] = React.useState(false)

  // Whether to render maximized geometry
  const maximized = win.maximized
  const geo = React.useMemo(() => {
    if (maximized) {
      return {
        left: 6,
        top: 6,
        width: typeof window !== "undefined" ? window.innerWidth - 12 : 1200,
        height:
          (typeof window !== "undefined" ? window.innerHeight : 800) -
          TASKBAR_HEIGHT -
          12,
      }
    }
    return {
      left: win.x,
      top: win.y,
      width: win.width,
      height: win.height,
    }
  }, [maximized, win.x, win.y, win.width, win.height])

  const onPointerMove = React.useCallback(
    (e: PointerEvent) => {
      const st = dragRef.current
      if (!st) return
      const dx = e.clientX - st.startX
      const dy = e.clientY - st.startY
      const vw = window.innerWidth
      const vh = window.innerHeight

      if (st.dir === "move") {
        const nx = st.origX + dx
        const ny = st.origY + dy
        setWindowBounds(win.id, {
          x: Math.min(Math.max(nx, -st.origW + 120), vw - 120),
          y: Math.min(Math.max(ny, 0), vh - TASKBAR_HEIGHT - 40),
        })
        return
      }

      let { origX: nx, origY: ny, origW: nw, origH: nh } = st
      if (st.dir.includes("e")) nw = Math.max(MIN_W, st.origW + dx)
      if (st.dir.includes("s")) nh = Math.max(MIN_H, st.origH + dy)
      if (st.dir.includes("w")) {
        const newW = Math.max(MIN_W, st.origW - dx)
        nx = st.origX + (st.origW - newW)
        nw = newW
      }
      if (st.dir.includes("n")) {
        const newH = Math.max(MIN_H, st.origH - dy)
        ny = st.origY + (st.origH - newH)
        nh = newH
      }
      // clamp within viewport
      ny = Math.max(0, Math.min(ny, vh - TASKBAR_HEIGHT - 40))
      nx = Math.min(nx, vw - 120)
      setWindowBounds(win.id, {
        x: nx,
        y: ny,
        width: nw,
        height: nh,
      })
    },
    [setWindowBounds, win.id],
  )

  const endDrag = React.useCallback(() => {
    dragRef.current = null
    setDragging(false)
  }, [])

  const beginDrag = (dir: ResizeDir | "move") => (e: React.PointerEvent) => {
    if (maximized && dir !== "move") return
    e.preventDefault()
    e.stopPropagation()
    if (maximized && dir === "move") {
      const pb = win.prevBounds ?? {
        x: win.x,
        y: win.y,
        width: win.width,
        height: win.height,
      }
      const newX = e.clientX - pb.width / 2
      const clampedX = Math.max(0, Math.min(newX, window.innerWidth - pb.width))
      setWindowBounds(win.id, {
        x: clampedX,
        y: 0,
        width: pb.width,
        height: pb.height,
      })
      toggleMaximize(win.id)
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: clampedX,
        origY: 0,
        origW: pb.width,
        origH: pb.height,
        dir: "move",
      }
    } else {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: win.x,
        origY: win.y,
        origW: win.width,
        origH: win.height,
        dir,
      }
    }
    setDragging(true)
    focusWindow(win.id)
  }

  React.useEffect(() => {
    if (!dragging) return
    const move = (e: PointerEvent) => onPointerMove(e)
    const up = () => endDrag()
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    return () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
    }
  }, [dragging, onPointerMove, endDrag])

  if (win.minimized) return null

  const Icon = win.icon

  const handles: { dir: ResizeDir; cls: string }[] = [
    { dir: "n", cls: "top-0 left-2 right-2 h-1.5 cursor-ns-resize" },
    { dir: "s", cls: "bottom-0 left-2 right-2 h-1.5 cursor-ns-resize" },
    { dir: "e", cls: "right-0 top-2 bottom-2 w-1.5 cursor-ew-resize" },
    { dir: "w", cls: "left-0 top-2 bottom-2 w-1.5 cursor-ew-resize" },
    { dir: "ne", cls: "top-0 right-0 w-3 h-3 cursor-nesw-resize" },
    { dir: "nw", cls: "top-0 left-0 w-3 h-3 cursor-nwse-resize" },
    { dir: "se", cls: "bottom-0 right-0 w-3 h-3 cursor-nwse-resize" },
    { dir: "sw", cls: "bottom-0 left-0 w-3 h-3 cursor-nesw-resize" },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 8 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className={cn(
        "pointer-events-auto absolute flex flex-col overflow-hidden rounded-xl border bg-card/95 text-card-foreground shadow-2xl",
        active
          ? "border-white/15 shadow-black/40 ring-1 ring-white/10"
          : "border-white/10 shadow-black/30",
        dragging && "transition-none",
      )}
      style={{
        left: geo.left,
        top: geo.top,
        width: geo.width,
        height: geo.height,
        zIndex: win.zIndex,
        boxShadow: active
          ? "0 24px 60px -12px rgba(0,0,0,0.55), 0 8px 24px -8px rgba(0,0,0,0.4)"
          : "0 12px 32px -10px rgba(0,0,0,0.45)",
      }}
      onPointerDown={() => focusWindow(win.id)}
    >
      {/* Title bar */}
      <div
        onPointerDown={beginDrag("move")}
        onDoubleClick={() => toggleMaximize(win.id)}
        className={cn(
          "flex h-9 shrink-0 items-center gap-2 px-3 no-select",
          "border-b border-border/60",
          active ? "bg-muted/40" : "bg-muted/20",
          "cursor-grab active:cursor-grabbing",
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="grid size-5 place-items-center rounded-md"
            style={{ background: "linear-gradient(135deg,#8b5cf6,#6366f1)" }}
          >
            <Icon className="size-3 text-white" />
          </span>
          <span className="truncate text-[13px] font-medium text-foreground/90">
            {win.title}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => minimizeWindow(win.id)}
            className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
            title="Minimize"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => toggleMaximize(win.id)}
            className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
            title={maximized ? "Restore" : "Maximize"}
          >
            {maximized ? (
              <Copy className="size-3.5 -scale-x-100" />
            ) : (
              <Square className="size-3" />
            )}
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => closeWindow(win.id)}
            className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-red-500/80 hover:text-white"
            title="Close"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="relative flex-1 overflow-hidden bg-card">
        <WindowContent win={win} />
      </div>

      {/* Resize handles */}
      {!maximized &&
        handles.map((h) => (
          <div
            key={h.dir}
            onPointerDown={beginDrag(h.dir)}
            className={cn("absolute z-20", h.cls)}
          />
        ))}
    </motion.div>
  )
}

/** Lazily render the app component so each app can be code-split later. */
import { getApp } from "@/lib/os/registry"
function WindowContent({ win }: { win: WindowState }) {
  const app = getApp(win.appId)
  if (!app) {
    return (
      <div className="grid h-full place-items-center text-sm text-muted-foreground">
        App not found: {win.appId}
      </div>
    )
  }
  const Comp = app.component
  return <Comp windowId={win.id} appId={app.id} payload={win.payload} />
}
