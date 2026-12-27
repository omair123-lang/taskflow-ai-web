import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";

export async function GET() {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http")
  );

  return NextResponse.json({
    geminiConfigured: isGeminiConfigured(),
    supabaseConfigured,
    model: isGeminiConfigured() ? process.env.GEMINI_MODEL || "gemini-2.5-flash" : "smart-local",
  });
}
