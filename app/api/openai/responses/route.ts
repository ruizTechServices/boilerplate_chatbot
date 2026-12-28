import { parseHistory } from "@/lib/chatSession";
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getOpenAICompletion } from "@/lib/functions/openai/responses";

export async function POST(req: Request) {
  try {
    const { history: rawHistory, message, model, system, maxOutputTokens } = await req.json();
    const history = parseHistory(rawHistory);
    if (!history) {
      return NextResponse.json({ error: "Invalid conversation history" }, { status: 400 });
    }
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json({ error: "'message' must be a non-empty string" }, { status: 400 });
    }

    const text = await getOpenAICompletion(message, model, {
      history,
      system,
      maxOutputTokens,
    });

    return NextResponse.json({ text });
  } catch (err) {
    console.error("/api/openai/responses error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
