import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type VFileRow = {
  id: string
  name: string
  type: string
  parentId: string | null
  content: string | null
  language: string | null
  createdAt: Date
  updatedAt: Date
}

// ---------------------------------------------------------------------------
// Seeding — runs only when the DB has ZERO VFile rows. Idempotent.
// ---------------------------------------------------------------------------
const WELCOME_MD = `# Welcome to Aether OS

This is your **virtual file system**. Everything you create here lives in the
browser, backed by a local SQLite database via Prisma.

## Quick tips
- Double-click a folder to enter it, double-click a file to open it in the
  Code Editor.
- Right-click an item (or empty space) to rename, delete, or create new files.
- Use the sidebar to jump between Locations quickly.

Enjoy exploring Aether OS!
`

const README_TXT = `Aether OS — Readme
-------------------
This is a plain text file. Open it in the Code Editor to edit, or rename it
from the Files app. Try creating your own folders and files!
`

const HELLO_JS = `// A tiny hello-world module.
export function greet(name) {
  return \`Hello, \${name}! Welcome to Aether OS.\`
}

console.log(greet("world"))
`

const APP_TS = `// A small TypeScript sample.
interface App {
  id: string
  title: string
}

function launch(app: App): string {
  return \`Launching \${app.title} (\${app.id})...\`
}

const aether: App = { id: "file-manager", title: "Files" }
console.log(launch(aether))
`

export async function seedIfEmpty(): Promise<void> {
  const total = await db.vFile.count()
  if (total > 0) return

  const documents = await db.vFile.create({
    data: { name: "Documents", type: "folder", parentId: null },
  })
  const projects = await db.vFile.create({
    data: { name: "Projects", type: "folder", parentId: null },
  })

  await db.vFile.create({
    data: {
      name: "welcome.md",
      type: "file",
      parentId: null,
      language: "md",
      content: WELCOME_MD,
    },
  })

  await db.vFile.create({
    data: {
      name: "readme.txt",
      type: "file",
      parentId: null,
      language: "txt",
      content: README_TXT,
    },
  })

  await db.vFile.create({
    data: {
      name: "hello.js",
      type: "file",
      parentId: projects.id,
      language: "js",
      content: HELLO_JS,
    },
  })

  await db.vFile.create({
    data: {
      name: "app.ts",
      type: "file",
      parentId: projects.id,
      language: "ts",
      content: APP_TS,
    },
  })

  // Reference documents so ESLint doesn't complain about an unused var — it
  // is genuinely part of the seeded tree even though we don't add children
  // to it by default.
  void documents
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function resolveParent(parentId: string | null | undefined): string | null {
  if (!parentId || parentId === "root") return null
  return parentId
}

function sortFiles(files: VFileRow[]): VFileRow[] {
  return [...files].sort((a, b) => {
    const af = a.type === "folder" ? 0 : 1
    const bf = b.type === "folder" ? 0 : 1
    if (af !== bf) return af - bf
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  })
}

// ---------------------------------------------------------------------------
// GET /api/files?parentId=<id | "root" | undefined>
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  try {
    await seedIfEmpty()
    const raw = req.nextUrl.searchParams.get("parentId")
    const parentId = resolveParent(raw)

    const files = await db.vFile.findMany({ where: { parentId } })
    return NextResponse.json({ files: sortFiles(files) })
  } catch (err) {
    console.error("[GET /api/files]", err)
    return NextResponse.json(
      { error: "Failed to list files" },
      { status: 500 },
    )
  }
}

// ---------------------------------------------------------------------------
// POST /api/files  { name, type, parentId?, content?, language? }
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const name = typeof body.name === "string" ? body.name.trim() : ""
    if (!name) {
      return NextResponse.json(
        { error: "name is required" },
        { status: 400 },
      )
    }
    const type =
      body.type === "folder" || body.type === "file" ? body.type : "file"
    const parentId = resolveParent(body?.parentId)

    const data: Record<string, unknown> = { name, type, parentId }
    if (type === "file") {
      if (typeof body.content === "string") data.content = body.content
      if (typeof body.language === "string") data.language = body.language
    }

    const file = await db.vFile.create({ data })
    return NextResponse.json({ file }, { status: 201 })
  } catch (err) {
    console.error("[POST /api/files]", err)
    return NextResponse.json(
      { error: "Failed to create file" },
      { status: 500 },
    )
  }
}
