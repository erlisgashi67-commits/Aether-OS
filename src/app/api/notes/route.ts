import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"

export async function GET() {
  const notes = await db.note.findMany({
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
  })
  return NextResponse.json({ notes })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const title = (body.title as string)?.trim() || "Untitled"
  const content = (body.content as string) ?? ""
  const color = (body.color as string) ?? "default"
  const note = await db.note.create({ data: { title, content, color } })
  return NextResponse.json({ note })
}

export async function PATCH(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 })
  const body = await req.json().catch(() => ({}))
  const data: Record<string, unknown> = {}
  if (typeof body.title === "string") data.title = body.title
  if (typeof body.content === "string") data.content = body.content
  if (typeof body.color === "string") data.color = body.color
  if (typeof body.pinned === "boolean") data.pinned = body.pinned
  const note = await db.note.update({ where: { id }, data })
  return NextResponse.json({ note })
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 })
  await db.note.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
