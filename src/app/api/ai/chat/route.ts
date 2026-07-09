import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import ZAI from "z-ai-web-dev-sdk"

const BASE_SYSTEM =
  "You are Aether, the AI copilot built into Aether OS — an AI-native browser desktop. You are concise, friendly, and practical. You can write code, explain concepts, brainstorm ideas, and help the user work with files, notes, and code. Format answers in Markdown. Use fenced code blocks with language tags for code."

interface ChatBody {
  sessionId?: string
  message: string
  system?: string
}

export async function POST(req: NextRequest) {
  let body: ChatBody
  try {
    body = (await req.json()) as ChatBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const message = (body.message ?? "").toString().trim()
  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 })
  }

  // Resolve or create a session.
  let sessionId = body.sessionId
  if (sessionId) {
    const existing = await db.chatSession.findUnique({
      where: { id: sessionId },
    })
    if (!existing) {
      sessionId = undefined
    }
  }

  // Persist the user message FIRST so it shows in history even if the LLM fails.
  if (!sessionId) {
    const title =
      message.length > 40 ? message.slice(0, 40).trim() + "…" : message
    const session = await db.chatSession.create({
      data: {
        title,
        messages: {
          create: { role: "user", content: message },
        },
      },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    sessionId = session.id
  } else {
    await db.chatMessage.create({
      data: { sessionId, role: "user", content: message },
    })
    await db.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    })
  }

  // Load conversation history (including the just-persisted user message).
  const history = await db.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "asc" },
    select: { role: true, content: true },
  })

  // Build messages for the LLM.
  const systemPrompt = body.system ? `${BASE_SYSTEM}\n\n${body.system}` : BASE_SYSTEM
  const messages = [
    { role: "assistant", content: systemPrompt },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ]

  let reply = ""
  try {
    const zai = await ZAI.create()
    const completion = await zai.chat.completions.create({
      messages,
      thinking: { type: "disabled" },
    })
    reply = completion.choices[0]?.message?.content ?? ""
    if (!reply) {
      reply =
        "I'm sorry, I couldn't generate a response just now. Please try again."
    }
  } catch (err) {
    console.error("[/api/ai/chat] LLM error:", err)
    // Persist a friendly assistant message so the conversation stays coherent.
    reply =
      "⚠️ I hit a problem reaching the model just now. Your message was saved — try sending it again in a moment."
    await db.chatMessage.create({
      data: { sessionId, role: "assistant", content: reply },
    })
    await db.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    })
    return NextResponse.json(
      { sessionId, reply, error: "LLM call failed" },
      { status: 500 },
    )
  }

  // Persist the assistant reply.
  await db.chatMessage.create({
    data: { sessionId, role: "assistant", content: reply },
  })
  await db.chatSession.update({
    where: { id: sessionId },
    data: { updatedAt: new Date() },
  })

  return NextResponse.json({ sessionId, reply })
}
