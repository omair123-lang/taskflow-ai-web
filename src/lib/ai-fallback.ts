import { addDays, nextMonday, startOfDay } from "date-fns";
import type {
  AiLanguage,
  AiParsedTask,
  AiPlanBlock,
  AiRecommendation,
  Priority,
  Recurrence,
} from "@/types/task";

function detectPriority(text: string): Priority {
  const lower = text.toLowerCase();
  if (/(urgent|asap|critical|important|deadline|high priority|zaroori|jaldi|exam|submit)/i.test(lower)) {
    return "high";
  }
  if (/(later|someday|low priority|optional|chill|whenever|free time)/i.test(lower)) {
    return "low";
  }
  return "medium";
}

function detectRecurrence(text: string): Recurrence {
  const lower = text.toLowerCase();
  if (/(every day|daily|roz|har roz)/i.test(lower)) return "daily";
  if (/(every week|weekly|har hafte|every monday|every sunday)/i.test(lower)) return "weekly";
  if (/(every month|monthly|har mahine)/i.test(lower)) return "monthly";
  return "none";
}

function detectDueDate(text: string): string | null {
  const lower = text.toLowerCase();
  const base = startOfDay(new Date());

  if (/(today|aaj|tonight)/i.test(lower)) return base.toISOString();
  if (/(tomorrow|kal)/i.test(lower)) return addDays(base, 1).toISOString();
  if (/(next week|agle hafte|monday)/i.test(lower)) return nextMonday(base).toISOString();

  const inDaysMatch = lower.match(/in\s+(\d+)\s+day/);
  if (inDaysMatch) {
    return addDays(base, Number(inDaysMatch[1])).toISOString();
  }
  return null;
}

function detectCategory(text: string, availableCategories: string[]): string {
  const lower = text.toLowerCase();
  const match = availableCategories.find((c) => lower.includes(c.toLowerCase()));
  if (match) return match;

  if (/(study|exam|homework|assignment|notes|course|class|padhai)/i.test(lower)) return "Study";
  if (/(gym|workout|run|walk|water|doctor|medicine|health|yoga)/i.test(lower)) return "Health";
  if (/(client|meeting|deploy|project|email|report|office|work|code|bug)/i.test(lower)) return "Work";
  return availableCategories[0] || "Personal";
}

function detectTags(text: string): string[] {
  const hashTags = Array.from(text.matchAll(/#([a-zA-Z0-9_-]+)/g)).map((m) => m[1].toLowerCase());
  const inferred: string[] = [];
  if (/(call|email|meeting|reply)/i.test(text)) inferred.push("communication");
  if (/(buy|shop|order|pay|bill)/i.test(text)) inferred.push("errand");
  if (/(code|build|bug|deploy|app|api)/i.test(text)) inferred.push("dev");
  return Array.from(new Set([...hashTags, ...inferred])).slice(0, 4);
}

export function localParseTask(prompt: string, categories: string[]): AiParsedTask {
  const cleanedTitle = prompt
    .replace(/#[a-zA-Z0-9_-]+/g, "")
    .replace(/\b(remind me to|please|task:|add task:?|todo:?|urgent|asap|tomorrow|today|kal|aaj|high priority|low priority|daily|weekly|monthly)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const title = cleanedTitle.length >= 3
    ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1)
    : prompt.trim();

  return {
    title,
    description: `Created from prompt: "${prompt.trim()}"`,
    priority: detectPriority(prompt),
    due_date: detectDueDate(prompt),
    category_name: detectCategory(prompt, categories),
    tags: detectTags(prompt),
    recurrence: detectRecurrence(prompt),
    subtasks: localBreakdownTask(title, "", "english").subtasks.slice(0, 3),
  };
}

export function localBreakdownTask(
  title: string,
  description: string,
  language: AiLanguage
): { subtasks: string[]; suggested_priority: Priority; reason: string } {
  const lower = `${title} ${description}`.toLowerCase();
  const priority = detectPriority(`${title} ${description}`);

  let subtasks: string[];
  if (/(study|exam|prepare|course|learn|assignment)/i.test(lower)) {
    subtasks =
      language === "hinglish"
        ? [
            "Syllabus aur important topics list banao",
            "Main concepts ke short notes revise karo",
            "Practice questions ya mock test solve karo",
            "Weak areas ka quick final revision karo",
          ]
        : [
            "Outline the key topics and requirements",
            "Review core concepts and summarize notes",
            "Complete practice problems or draft",
            "Do a final check and fill weak spots",
          ];
  } else if (/(build|app|code|website|deploy|project|bug|feature)/i.test(lower)) {
    subtasks =
      language === "hinglish"
        ? [
            "Requirements aur UI flow clear karo",
            "Core logic / components implement karo",
            "Mobile aur desktop par test karke bugs fix karo",
            "Final build check karke deploy karo",
          ]
        : [
            "Define requirements and scope",
            "Implement core logic and UI components",
            "Test edge cases and fix issues",
            "Verify build and prepare deployment",
          ];
  } else if (/(workout|gym|run|fitness|health)/i.test(lower)) {
    subtasks =
      language === "hinglish"
        ? [
            "5 minute warm-up karo",
            "Main workout session complete karo",
            "Stretching aur hydration complete karo",
          ]
        : [
            "Warm up for 5 minutes",
            "Complete the main workout set",
            "Cool down, stretch, and hydrate",
          ];
  } else {
    subtasks =
      language === "hinglish"
        ? [
            `"${title.slice(0, 36)}" ke liye zaroori details gather karo`,
            "Main action step 25 minute focus session mein finish karo",
            "Final result verify karke done mark karo",
          ]
        : [
            `Gather materials and details for "${title.slice(0, 36)}"`,
            "Complete the main action in a focused 25-minute block",
            "Review outcome and mark task done",
          ];
  }

  return {
    subtasks,
    suggested_priority: priority,
    reason:
      language === "hinglish"
        ? `Task ke keywords aur urgency ke basis par "${priority}" priority suggest ki gayi hai.`
        : `Suggested "${priority}" priority based on task urgency keywords and scope.`,
  };
}

export function localDailyPlan(
  tasks: Array<{ title: string; priority: Priority; status: string; due_date: string | null }>,
  language: AiLanguage,
  dailyGoal: number
): { summary: string; plan: AiPlanBlock[]; recommendations: AiRecommendation[] } {
  const openTasks = tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      const w = { high: 3, medium: 2, low: 1 };
      return w[b.priority] - w[a.priority];
    });

  const slots = ["09:00 AM", "10:15 AM", "11:30 AM", "02:00 PM", "03:30 PM", "05:00 PM"];
  const plan: AiPlanBlock[] = openTasks.slice(0, Math.min(dailyGoal, 6)).map((task, idx) => ({
    time_block: slots[idx] || "06:00 PM",
    task_title: task.title,
    priority: task.priority,
    duration_minutes: task.priority === "high" ? 50 : task.priority === "medium" ? 35 : 25,
    reason:
      language === "hinglish"
        ? task.priority === "high"
          ? "Subah ki high energy mein pehle khatam karo."
          : "Mid-day steady focus block ke liye best."
        : task.priority === "high"
        ? "Tackle first while focus and energy are highest."
        : "Good fit for a steady focus block.",
  }));

  const highCount = openTasks.filter((t) => t.priority === "high").length;
  const recommendations: AiRecommendation[] = [
    {
      title: language === "hinglish" ? "Eat the Frog Rule" : "Start with One High-Impact Task",
      detail:
        language === "hinglish"
          ? highCount > 0
            ? `Aapke paas ${highCount} high-priority tasks hain. Pehle sabse important task complete karne se din ka momentum banega.`
            : "Abhi koi urgent high-priority task pending nahi hai — aaram se steady progress karo."
          : highCount > 0
          ? `You have ${highCount} high-priority tasks open. Finishing the top one first builds strong momentum.`
          : "No urgent high-priority tasks open — great time to clear backlog or plan ahead.",
      action_type: "focus",
    },
    {
      title: language === "hinglish" ? "25-Min Focus Sprint" : "Use 25-Minute Focus Sprints",
      detail:
        language === "hinglish"
          ? "Phone notifications 25 minute ke liye silent karke ek-ek task pe kaam karo, phir 5 minute break lo."
          : "Silence distractions for 25 minutes on a single task, then take a short 5-minute reset.",
      action_type: "habit",
    },
    {
      title: language === "hinglish" ? "Bade Tasks Chhote Karo" : "Break Down Complex Tasks",
      detail:
        language === "hinglish"
          ? "Agar koi task start karne mein mushkil lage, usse 'AI Breakdown' se 3-4 chhote subtasks mein tod lo."
          : "If a task feels heavy, use AI Breakdown to split it into 3–4 concrete subtasks.",
      action_type: "breakdown",
    },
  ];

  const summary =
    language === "hinglish"
      ? `${openTasks.length} pending tasks mein se top ${plan.length} tasks aapke aaj ke schedule mein arrange kiye gaye hain.`
      : `Prioritized ${plan.length} of your ${openTasks.length} open tasks into focused blocks for today.`;

  return { summary, plan, recommendations };
}
