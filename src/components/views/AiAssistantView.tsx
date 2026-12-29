"use client";

import React, { useState } from "react";
import {
  CalendarClock,
  Check,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import type { AiParsedTask, AiPlanBlock, AiRecommendation } from "@/types/task";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { PriorityBadge } from "@/components/Badges";
import { formatDueDate } from "@/lib/utils";
import { localDailyPlan, localParseTask } from "@/lib/ai-fallback";
import { SplitText } from "@/components/motion/SplitText";

export function AiAssistantView() {
  const { tasks, categories, profile, aiStatus, createTask, notify } = useTaskFlow();

  const [prompt, setPrompt] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsedTask, setParsedTask] = useState<AiParsedTask | null>(null);
  const [parseProvider, setParseProvider] = useState<string>("");

  const [planning, setPlanning] = useState(false);
  const [planSummary, setPlanSummary] = useState<string>("");
  const [planBlocks, setPlanBlocks] = useState<AiPlanBlock[]>([]);
  const [recommendations, setRecommendations] = useState<AiRecommendation[]>([]);
  const [planProvider, setPlanProvider] = useState<string>("");

  const voice = useVoiceInput(
    (transcript) => {
      setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
      notify("Voice captured — tap Parse with AI!", "success");
    },
    profile.ai_language === "hindi" ? "hi-IN" : "en-IN"
  );

  const handleParse = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = prompt.trim();
    if (clean.length < 2) {
      notify("Type or speak a task first.", "info");
      return;
    }

    setParsing(true);
    try {
      const res = await fetch("/api/ai/parse-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: clean,
          language: profile.ai_language,
          categories: categories.map((c) => c.name),
        }),
      });
      if (!res.ok) throw new Error("API unavailable");
      const data = await res.json();
      setParsedTask(data.task);
      setParseProvider(data.provider || "smart-local");
    } catch {
      setParsedTask(localParseTask(clean, categories.map((c) => c.name)));
      setParseProvider("smart-local");
    } finally {
      setParsing(false);
    }
  };

  const handleSaveParsedTask = async () => {
    if (!parsedTask) return;
    const catMatch = categories.find(
      (c) => c.name.toLowerCase() === parsedTask.category_name.toLowerCase()
    );
    await createTask({
      title: parsedTask.title,
      description: parsedTask.description,
      priority: parsedTask.priority,
      category_id: catMatch?.id ?? categories[0]?.id ?? null,
      tags: parsedTask.tags,
      due_date: parsedTask.due_date,
      recurrence: parsedTask.recurrence,
      subtasks: parsedTask.subtasks,
    });
    setParsedTask(null);
    setPrompt("");
  };

  const handleGeneratePlan = async () => {
    setPlanning(true);
    const openTasks = tasks
      .filter((t) => !t.is_archived && !t.is_trashed && t.status !== "done")
      .slice(0, 30)
      .map((t) => ({
        title: t.title,
        priority: t.priority,
        status: t.status,
        due_date: t.due_date,
      }));

    try {
      const res = await fetch("/api/ai/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tasks: openTasks,
          language: profile.ai_language,
          dailyGoal: profile.daily_goal,
        }),
      });
      if (!res.ok) throw new Error("API unavailable");
      const data = await res.json();
      setPlanSummary(data.summary || "");
      setPlanBlocks(Array.isArray(data.plan) ? data.plan : []);
      setRecommendations(Array.isArray(data.recommendations) ? data.recommendations : []);
      setPlanProvider(data.provider || "smart-local");
      notify("Daily plan generated!", "success");
    } catch {
      const fallback = localDailyPlan(openTasks, profile.ai_language, profile.daily_goal);
      setPlanSummary(fallback.summary);
      setPlanBlocks(fallback.plan);
      setRecommendations(fallback.recommendations);
      setPlanProvider("smart-local");
      notify("Daily plan generated!", "success");
    } finally {
      setPlanning(false);
    }
  };

  const quickExamples = [
    "Kal urgent DSA exam revision notes finish karna hai #study",
    "Pay electricity bill tomorrow high priority #errand",
    "Morning 30 min workout daily #health",
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SplitText
            text="AI Assistant"
            as="h1"
            mode="chars"
            className="text-2xl font-bold tracking-tight text-[var(--text)]"
          />
          <p className="text-sm text-[var(--text-muted)]">
            Create tasks from natural language or voice, and generate your focused daily plan.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
          <Sparkles className="h-3.5 w-3.5" />
          {aiStatus.geminiConfigured ? `Live: ${aiStatus.model}` : "Smart Local AI (Free Ready)"}
        </span>
      </div>

      {/* Natural Language & Voice Task Creator */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--text)]">Smart Task Creator</h2>
        </div>

        <form onSubmit={handleParse} className="space-y-3">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Tomorrow finish client UI review urgent #work"
            className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {quickExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {ex.slice(0, 32)}…
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={voice.isListening ? voice.stopListening : voice.startListening}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  voice.isListening
                    ? "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                {voice.isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {voice.isListening ? "Stop" : "Speak"}
              </button>
              <button
                type="submit"
                disabled={parsing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {parsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Parse with AI
              </button>
            </div>
          </div>

          {voice.error && <p className="text-xs text-[var(--danger)]">{voice.error}</p>}
        </form>

        {parsedTask && (
          <div className="mt-4 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text)]">{parsedTask.title}</h3>
                  <PriorityBadge priority={parsedTask.priority} />
                  <span className="rounded bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                    {parsedTask.category_name}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Due: {formatDueDate(parsedTask.due_date)} · Repeat: {parsedTask.recurrence} · Source:{" "}
                  {parseProvider === "gemini" ? "Gemini AI" : "Smart Local Parser"}
                </p>
                {parsedTask.subtasks.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-[var(--text)]">
                    {parsedTask.subtasks.map((st, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <Check className="h-3 w-3 text-[var(--accent)]" />
                        {st}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="button"
                onClick={handleSaveParsedTask}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            </div>
          </div>
        )}
      </div>

      {/* AI Daily Planning Assistant */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Daily Planning Assistant</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Turns your open tasks into focused time blocks &amp; actionable tips.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGeneratePlan}
            disabled={planning}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {planning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Generate Today&apos;s Plan
          </button>
        </div>

        {planSummary && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--text)]">
              <strong className="font-semibold">
                {planProvider === "gemini" ? "Gemini AI" : "Smart Planner"}:
              </strong>{" "}
              {planSummary}
            </div>

            {planBlocks.length > 0 && (
              <div className="space-y-2">
                {planBlocks.map((block, idx) => (
                  <div
                    key={`${block.task_title}-${idx}`}
                    className="flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="shrink-0 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--accent)]">
                        {block.time_block}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-[var(--text)]">
                          {block.task_title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">{block.reason}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pl-1 sm:pl-0">
                      <span className="text-xs text-[var(--text-subtle)]">
                        {block.duration_minutes}m
                      </span>
                      <PriorityBadge priority={block.priority} compact />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {recommendations.length > 0 && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
                  >
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                      <Lightbulb className="h-3.5 w-3.5" />
                      {rec.title}
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">{rec.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
