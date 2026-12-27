import { NextResponse } from "next/server";
import { aiParseSchema } from "@/lib/validators";
import { callGeminiJson } from "@/lib/gemini";
import { localParseTask } from "@/lib/ai-fallback";
import type { AiParsedTask } from "@/types/task";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = aiParseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { prompt, language, categories } = parsed.data;
    const today = new Date().toISOString();

    const systemPrompt = `You are TaskFlow AI's task parser. Convert the user's natural language task into strict JSON matching this shape:
{
  "title": string (concise, max 120 chars),
  "description": string,
  "priority": "high" | "medium" | "low",
  "due_date": string ISO-8601 timestamp or null (current time: ${today}),
  "category_name": string (pick from: ${categories.join(", ") || "Personal, Work, Study, Health"}),
  "tags": string[] (max 4 short lowercase words without #),
  "recurrence": "none" | "daily" | "weekly" | "monthly",
  "subtasks": string[] (2 to 4 actionable short subtasks)
}
Respond in ${language === "hinglish" ? "natural Hinglish (Roman Hindi + English)" : language}. Output JSON only.`;

    const geminiResult = await callGeminiJson<AiParsedTask>(systemPrompt, prompt);

    if (geminiResult && typeof geminiResult.title === "string" && geminiResult.title.trim()) {
      return NextResponse.json({
        provider: "gemini",
        task: {
          title: geminiResult.title.slice(0, 240),
          description: geminiResult.description || "",
          priority: ["high", "medium", "low"].includes(geminiResult.priority)
            ? geminiResult.priority
            : "medium",
          due_date: geminiResult.due_date || null,
          category_name: geminiResult.category_name || categories[0] || "Personal",
          tags: Array.isArray(geminiResult.tags) ? geminiResult.tags.slice(0, 4) : [],
          recurrence: ["none", "daily", "weekly", "monthly"].includes(geminiResult.recurrence)
            ? geminiResult.recurrence
            : "none",
          subtasks: Array.isArray(geminiResult.subtasks) ? geminiResult.subtasks.slice(0, 5) : [],
        },
      });
    }

    return NextResponse.json({
      provider: "smart-local",
      task: localParseTask(prompt, categories),
    });
  } catch {
    return NextResponse.json({ error: "Failed to parse task" }, { status: 500 });
  }
}
