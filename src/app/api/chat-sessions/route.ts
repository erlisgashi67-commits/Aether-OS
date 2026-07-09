import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")
  if (id) {
    const session = await db.chatSession.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    })
    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 },
      )
    }
    return NextResponse.json({
      session: {
        id: session.id,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      },
      messages: session.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      })),
    })
  }

  const sessions = await db.chatSession.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
    },
  })
  return NextResponse.json({ sessions })
}

export async function POST() {
  const session = await db.chatSession.create({
    data: { title: "New conversation" },
  })
  return NextResponse.json({
    session: {
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    },
  })
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 })
  }
  // ChatMessage has onDelete: Cascade, so messages are removed automatically.
  await db.chatSession.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
