import { NextResponse } from "next/server";
import { aiBreakdownSchema } from "@/lib/validators";
import { callGeminiJson } from "@/lib/gemini";
import { localBreakdownTask } from "@/lib/ai-fallback";
import type { Priority } from "@/types/task";

interface BreakdownResult {
  subtasks: string[];
  suggested_priority: Priority;
  reason: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = aiBreakdownSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { title, description, language } = parsed.data;
    const systemPrompt = `You are TaskFlow AI's task coach. Break the task into 3 to 5 clear, actionable subtasks and suggest priority.
Return strict JSON:
{
  "subtasks": string[],
  "suggested_priority": "high" | "medium" | "low",
  "reason": string (1 short sentence explaining priority)
}
Respond in ${language === "hinglish" ? "natural Hinglish (Roman Hindi + English)" : language}. Output JSON only.`;

    const userPrompt = `Task: ${title}\nDetails: ${description || "None"}`;
    const geminiResult = await callGeminiJson<BreakdownResult>(systemPrompt, userPrompt);

    if (geminiResult && Array.isArray(geminiResult.subtasks) && geminiResult.subtasks.length > 0) {
      return NextResponse.json({
        provider: "gemini",
        subtasks: geminiResult.subtasks.slice(0, 6),
        suggested_priority: ["high", "medium", "low"].includes(geminiResult.suggested_priority)
          ? geminiResult.suggested_priority
          : "medium",
        reason: geminiResult.reason || "",
      });
    }

    return NextResponse.json({
      provider: "smart-local",
      ...localBreakdownTask(title, description, language),
    });
  } catch {
    return NextResponse.json({ error: "Failed to break down task" }, { status: 500 });
  }
}
