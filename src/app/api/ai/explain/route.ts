import { NextRequest, NextResponse } from "next/server"
import ZAI from "z-ai-web-dev-sdk"

interface ExplainBody {
  code: string
  language?: string
}

export async function POST(req: NextRequest) {
  let body: ExplainBody
  try {
    body = (await req.json()) as ExplainBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const code = (body.code ?? "").toString()
  if (!code.trim()) {
    return NextResponse.json({ error: "code is required" }, { status: 400 })
  }
  const language = (body.language ?? "code").toString()

  const system =
    "You are Aether, an expert code reviewer inside Aether OS's code editor. " +
    "Explain what the given code does in clear, friendly Markdown. " +
    "Cover the purpose, the key parts, and any noteworthy behaviour or gotchas. " +
    "Use fenced code blocks for short snippets when helpful."

  const user = `Explain this ${language} code:\n\n\`\`\`${language}\n${code}\n\`\`\``

  try {
    const zai = await ZAI.create()
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "assistant", content: system },
        { role: "user", content: user },
      ],
      thinking: { type: "disabled" },
    })
    const explanation =
      completion.choices[0]?.message?.content ??
      "I couldn't generate an explanation for this code."
    return NextResponse.json({ explanation })
  } catch (err) {
    console.error("[/api/ai/explain] error:", err)
    return NextResponse.json(
      {
        error: "Failed to explain code",
        explanation:
          "⚠️ I couldn't reach the model to explain this code. Please try again.",
      },
      { status: 500 },
    )
  }
}
