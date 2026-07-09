import { NextRequest, NextResponse } from "next/server"
import ZAI from "z-ai-web-dev-sdk"

interface GenerateBody {
  prompt: string
  language?: string
}

function stripFences(raw: string): string {
  let out = raw.trim()
  // Remove a leading ```lang fence and trailing ``` fence if present.
  const fenceStart = out.match(/^```[a-zA-Z0-9_+-]*\s*\n/)
  if (fenceStart) {
    out = out.slice(fenceStart[0].length)
  }
  if (out.endsWith("```")) {
    out = out.slice(0, -3)
  }
  return out.trim()
}

export async function POST(req: NextRequest) {
  let body: GenerateBody
  try {
    body = (await req.json()) as GenerateBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const prompt = (body.prompt ?? "").toString().trim()
  if (!prompt) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 })
  }
  const language = (body.language ?? "javascript").toString()

  const system =
    "You are Aether, a code-generation copilot inside Aether OS's code editor. " +
    "Generate clean, working code that satisfies the user's request. " +
    "Return ONLY the code — no explanation, no commentary. " +
    "Do not wrap it in Markdown fences. The output will be inserted directly into the editor."

  const user = `Language: ${language}\n\nRequest: ${prompt}`

  try {
    const zai = await ZAI.create()
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "assistant", content: system },
        { role: "user", content: user },
      ],
      thinking: { type: "disabled" },
    })
    const raw = completion.choices[0]?.message?.content ?? ""
    const code = stripFences(raw)
    return NextResponse.json({ code })
  } catch (err) {
    console.error("[/api/ai/generate] error:", err)
    return NextResponse.json(
      { error: "Failed to generate code", code: "" },
      { status: 500 },
    )
  }
}
