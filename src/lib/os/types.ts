import type { LucideIcon } from "lucide-react"
import type { ComponentType } from "react"

export interface WindowState {
  id: string
  appId: string
  title: string
  icon: LucideIcon
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  minimized: boolean
  maximized: boolean
  prevBounds?: { x: number; y: number; width: number; height: number }
  payload?: Record<string, unknown>
}

export interface AppProps {
  windowId: string
  appId: string
  payload?: Record<string, unknown>
}

export interface AppDefinition {
  id: string
  title: string
  icon: LucideIcon
  component: ComponentType<AppProps>
  defaultSize?: { width: number; height: number }
  minWidth?: number
  minHeight?: number
  singleInstance?: boolean
  showOnDesktop?: boolean
  showInStartMenu?: boolean
  pinnedToTaskbar?: boolean
  accent?: string
  category?: "system" | "productivity" | "developer" | "ai"
  description?: string
}

export interface NotificationItem {
  id: string
  title: string
  body: string
  appId?: string
  icon?: LucideIcon
  createdAt: number
}

export type WallpaperId =
  | "aurora"
  | "mesh"
  | "sunset"
  | "ocean"
  | "forest"
  | "mono"
  | "grape"

export type AccentId =
  | "violet"
  | "emerald"
  | "rose"
  | "amber"
  | "cyan"
  | "orange"
