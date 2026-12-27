import { NextResponse } from "next/server";
import { aiPlanSchema } from "@/lib/validators";
import { callGeminiJson } from "@/lib/gemini";
import { localDailyPlan } from "@/lib/ai-fallback";
import type { AiPlanBlock, AiRecommendation } from "@/types/task";

interface PlanResult {
  summary: string;
  plan: AiPlanBlock[];
  recommendations: AiRecommendation[];
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = aiPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { tasks, language, dailyGoal } = parsed.data;
    const systemPrompt = `You are TaskFlow AI's daily planning assistant. Create a realistic focused daily plan from the user's open tasks (max ${dailyGoal} blocks) plus 3 crisp productivity recommendations.
Return strict JSON:
{
  "summary": string (1-2 short sentences),
  "plan": [{ "time_block": string, "task_title": string, "priority": "high"|"medium"|"low", "duration_minutes": number, "reason": string }],
  "recommendations": [{ "title": string, "detail": string, "action_type": "focus"|"reschedule"|"breakdown"|"habit" }]
}
Respond in ${language === "hinglish" ? "natural Hinglish (Roman Hindi + English)" : language}. Output JSON only.`;

    const userPrompt = `Daily goal: ${dailyGoal} tasks.\nTasks JSON:\n${JSON.stringify(tasks)}`;
    const geminiResult = await callGeminiJson<PlanResult>(systemPrompt, userPrompt);

    if (geminiResult && Array.isArray(geminiResult.plan)) {
      return NextResponse.json({
        provider: "gemini",
        summary: geminiResult.summary || "",
        plan: geminiResult.plan.slice(0, 8),
        recommendations: Array.isArray(geminiResult.recommendations)
          ? geminiResult.recommendations.slice(0, 4)
          : [],
      });
    }

    return NextResponse.json({
      provider: "smart-local",
      ...localDailyPlan(tasks, language, dailyGoal),
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate daily plan" }, { status: 500 });
  }
}
