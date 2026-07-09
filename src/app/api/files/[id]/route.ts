import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"

// ---------------------------------------------------------------------------
// Recursively delete a folder and ALL of its descendants.
// We do a breadth-first traversal collecting ids level by level, then delete
// them in reverse-depth order (deepest first) so we never violate the
// implicit parent->child relationship in the flat table.
// ---------------------------------------------------------------------------
async function collectDescendantIds(rootId: string): Promise<string[]> {
  const ids: string[] = [rootId]
  let frontier: string[] = [rootId]

  while (frontier.length > 0) {
    const children = await db.vFile.findMany({
      where: { parentId: { in: frontier } },
      select: { id: true },
    })
    const next = children.map((c) => c.id)
    if (next.length === 0) break
    ids.push(...next)
    frontier = next
  }

  return ids
}

// ---------------------------------------------------------------------------
// GET /api/files/<id>
// ---------------------------------------------------------------------------
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const file = await db.vFile.findUnique({ where: { id } })
    if (!file) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    return NextResponse.json({ file })
  } catch (err) {
    console.error("[GET /api/files/[id]]", err)
    return NextResponse.json(
      { error: "Failed to fetch file" },
      { status: 500 },
    )
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/files/<id>  { name?, content?, language? }
// ---------------------------------------------------------------------------
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const existing = await db.vFile.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}

    if (typeof body.name === "string") {
      const name = body.name.trim()
      if (!name) {
        return NextResponse.json(
          { error: "name cannot be empty" },
          { status: 400 },
        )
      }
      data.name = name
    }
    if (typeof body.content === "string") data.content = body.content
    if (typeof body.language === "string") data.language = body.language

    const file = await db.vFile.update({ where: { id }, data })
    return NextResponse.json({ file })
  } catch (err) {
    console.error("[PATCH /api/files/[id]]", err)
    return NextResponse.json(
      { error: "Failed to update file" },
      { status: 500 },
    )
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/files/<id>
// ---------------------------------------------------------------------------
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const existing = await db.vFile.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    if (existing.type === "folder") {
      const ids = await collectDescendantIds(id)
      // Delete deepest-first to keep referential integrity clean. SQLite
      // doesn't enforce FKs here, but doing it in this order is safe and
      // obvious to reason about.
      for (let i = ids.length - 1; i >= 0; i--) {
        await db.vFile.deleteMany({ where: { id: ids[i] } })
      }
    } else {
      await db.vFile.delete({ where: { id } })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[DELETE /api/files/[id]]", err)
    return NextResponse.json(
      { error: "Failed to delete file" },
      { status: 500 },
    )
  }
}
