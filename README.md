# Aether OS

> An AI-native operating system that lives entirely in your browser.

Aether OS blends a real desktop window manager with an AI copilot that can
write code, explain anything on your screen, create files, and automate
workflows — all running in a single Next.js app. No install, no download:
open the URL and you're "booting" a desktop.

![Aether OS — Desktop](docs/desktop.png)

---

## ✨ Highlights

- **Real window manager** — every window is draggable, resizable from 8
  edges/corners, minimizable, maximizable, and focus-stacked. Built from
  scratch with pointer events + Framer Motion.
- **AI-first, not a Windows clone** — the AI is woven through the OS:
  - Ask it anything from the **Start menu search** (type a question →
    "Ask Aether").
  - It can **generate code** and insert it straight into the editor.
  - It can **explain** any code you're editing.
  - It can **create notes** from its own replies.
  - The terminal has an `ai <question>` command for quick questions.
- **8 working apps** out of the box.
- **Persistent state** — files, notes, and chat sessions are saved to a
  SQLite database via Prisma. Your wallpaper, accent color, and theme
  persist in `localStorage`.
- **Polished chrome** — animated boot sequence, glassmorphism, custom
  scrollbars, light/dark mode, 7 wallpapers, 6 accent colors.

![Aether OS — In action](docs/in-action.png)

---

## 🖥️ The Desktop Shell

| Component | Description |
|-----------|-------------|
| **Boot screen** | Animated logo, progress bar, staged boot sequence |
| **Desktop** | Wallpaper, app icons, live clock + greeting widget |
| **Window manager** | Drag, resize (8 handles), minimize, maximize, close, z-ordering |
| **Taskbar** | Start button, pinned + running apps with live indicators, system tray |
| **Start menu** | App search **and** "Ask Aether" — type a question, open the AI with it |
| **Notification center** | Quick toggles (Wi-Fi, Bluetooth, airplane, theme, volume) + feed |
| **Themes** | Light/dark + 7 wallpapers + 6 accents, all persisted |

**Keyboard shortcuts**

| Shortcut | Action |
|----------|--------|
| `Ctrl` / `⌘` + `K` | Open the AI Assistant |
| `Ctrl` + `` ` `` | Open the Terminal |
| `Esc` | Close the Start menu |
| Double-click title bar | Maximize / restore window |

---

## 📦 The Apps

| App | What it does |
|-----|--------------|
| **Aether Assistant** | Chat with the LLM. Conversation history saved to DB, markdown + syntax-highlighted code blocks, typewriter reveal, "create note from reply" action. |
| **File Manager** | Virtual file system (Prisma/SQLite) with seeded folders/files, breadcrumb navigation, create/rename/delete. Double-click a file → opens in the Code Editor. |
| **Terminal** | A real shell: `help`, `ls`, `cat`, `touch`, `mkdir`, `neofetch`, `theme`, `open <app>`, and `ai <question>` (calls the LLM inline). |
| **Code Editor** | Monaco-powered (the real VS Code editor). File tabs, save (`Ctrl+S`), and an AI panel that **explains code** and **generates code** from a prompt. |
| **Notes** | Markdown notes persisted to DB, sidebar search, colors, pin, auto-save. |
| **Calculator** | Full calculator with keyboard support and history. |
| **Browser** | iframe browser with address bar, back/forward/reload, bookmark home page. |
| **Settings** | Theme, wallpaper, accent, volume, shortcuts, about. |

![Aether OS — AI chat](docs/ai-chat.png)

---

## 🧠 The AI Layer

This is what makes Aether OS feel AI-native rather than a desktop skin:

- **`POST /api/ai/chat`** — multi-turn conversation with the Z.ai LLM,
  persisted to `ChatSession` / `ChatMessage` tables.
- **`POST /api/ai/explain`** — explain a code snippet in Markdown.
- **`POST /api/ai/generate`** — generate code from a prompt (returns raw
  code, fences stripped, ready to drop into the editor).
- The **Start menu** routes questions to the assistant with an
  `initialPrompt` payload.
- The **terminal**'s `ai` command hits the same chat endpoint inline.

All AI calls run **server-side** via `z-ai-web-dev-sdk` — the key never
reaches the browser.

---

## 🏗️ Architecture

```
Frontend      Next.js 16 (App Router) · React 19 · TypeScript
Styling       Tailwind CSS 4 · shadcn/ui · Framer Motion
State         Zustand (OS shell) · TanStack Query (server data)
Editor        Monaco (@monaco-editor/react, SSR-safe lazy load)
Database      Prisma ORM · SQLite
AI            z-ai-web-dev-sdk (server-only) · LLM chat completions
```

### Project structure

```
src/
├── app/
│   ├── api/
│   │   ├── ai/            # chat, explain, generate
│   │   ├── chat-sessions/ # conversation CRUD
│   │   ├── files/         # virtual file system CRUD + seed
│   │   └── notes/         # notes CRUD
│   ├── layout.tsx
│   └── page.tsx           # renders <DesktopOS/>
├── components/
│   ├── desktop/           # BootScreen, Desktop, Window, Taskbar,
│   │                      # StartMenu, NotificationCenter, DesktopOS
│   └── apps/              # AIAssistant, FileManager, Terminal,
│                          # CodeEditor, Notes, Calculator, Browser, Settings
└── lib/
    ├── os/                # types, zustand store, app registry, constants
    ├── db.ts              # Prisma client
    └── utils.ts
prisma/
└── schema.prisma          # VFile, Note, ChatSession, ChatMessage
```

### The app contract

Every app is registered in `src/lib/os/registry.ts`:

```ts
interface AppDefinition {
  id: string
  title: string
  icon: LucideIcon
  component: ComponentType<AppProps>
  defaultSize?: { width: number; height: number }
  singleInstance?: boolean
  category?: "system" | "productivity" | "developer" | "ai"
  // ...
}

interface AppProps {
  windowId: string
  appId: string
  payload?: Record<string, unknown>  // e.g. { fileId } to open a file
}
```

Apps open other apps through the store:

```ts
const openApp = useOS((s) => s.openApp)
openApp(getApp("code-editor"), { fileId: "abc123" })
```

Single-instance apps merge new payloads onto their existing window, so
opening a different file in an already-open Code Editor just switches
the active file.

---

## 🚀 Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ / [Bun](https://bun.sh/)
- A SQLite database (file-based, auto-created)

### Install & run

```bash
bun install            # or npm install

# set up the database
bun run db:push

# start the dev server
bun run dev
```

Open `http://localhost:3000` and watch the desktop boot.

### Scripts

| Script | Description |
|--------|-------------|
| `bun run dev` | Start the dev server on port 3000 |
| `bun run lint` | Run ESLint |
| `bun run db:push` | Push the Prisma schema to SQLite |
| `bun run db:generate` | Regenerate the Prisma client |
| `bun run build` | Production build |

---

## 🗄️ Data model

```prisma
model VFile {          // virtual file system
  id        String   @id @default(cuid())
  name      String
  type      String   // "file" | "folder"
  parentId  String?  // null = root
  content   String?
  language  String?  // js, ts, md, txt...
}

model Note {
  id        String   @id @default(cuid())
  title     String
  content   String   @default("")
  color     String   @default("default")
  pinned    Boolean  @default(false)
}

model ChatSession {
  id        String        @id @default(cuid())
  title     String        @default("New conversation")
  messages  ChatMessage[]
}

model ChatMessage {
  id        String      @id @default(cuid())
  sessionId String
  role      String      // "user" | "assistant"
  content   String
  session   ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}
```

On first run, the file API seeds a default structure (`Documents/`,
`Projects/`, `welcome.md`, `readme.txt`, `Projects/hello.js`,
`Projects/app.ts`) so the desktop isn't empty.

---

## 🛣️ Roadmap

Aether OS is built in phases. The current release covers **Phases 1–4**.

- [x] **Phase 1 — Desktop**: boot, windows, taskbar, start menu, notifications, themes
- [x] **Phase 2 — Core apps**: Files, Notes, Calculator, Browser, Settings
- [x] **Phase 3 — Developer tools**: Terminal, Monaco editor, file explorer
- [x] **Phase 4 — AI**: chat, code generation, code explanation, AI file creation
- [ ] **Phase 5 — Cloud**: accounts, sync, shared workspaces, collaboration
- [ ] **Phase 6 — Advanced**: plugin marketplace, virtual desktops, PWA offline, voice

---

## 📄 License

MIT — build on it, ship it, make it yours.

---

<p align="center">
  <strong>Aether OS</strong> · The AI-native browser desktop.<br>
  Built with Next.js, React, Tailwind, Prisma, and Z.ai.
</p>
