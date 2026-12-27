import { addDays, subDays, startOfDay } from "date-fns";
import type { Category, Task } from "@/types/task";
import { generateId } from "./utils";

export function createSampleDataset(userId: string, existingCategories: Category[]): Task[] {
  const today = startOfDay(new Date());
  const byName = (name: string) =>
    existingCategories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id ??
    existingCategories[0]?.id ??
    null;

  const makeTask = (
    title: string,
    description: string,
    priority: Task["priority"],
    status: Task["status"],
    categoryName: string,
    tags: string[],
    dueOffsetDays: number | null,
    recurrence: Task["recurrence"],
    subtasks: Array<[string, boolean]>,
    completedOffsetDays?: number
  ): Task => {
    const id = generateId();
    const nowIso = new Date().toISOString();
    return {
      id,
      user_id: userId,
      category_id: byName(categoryName),
      title,
      description,
      priority,
      status,
      tags,
      due_date: dueOffsetDays === null ? null : addDays(today, dueOffsetDays).toISOString(),
      reminder_at: null,
      recurrence,
      position: 0,
      is_archived: false,
      is_trashed: false,
      trashed_at: null,
      completed_at:
        status === "done"
          ? subDays(new Date(), completedOffsetDays ?? 0).toISOString()
          : null,
      created_at: subDays(new Date(), 3).toISOString(),
      updated_at: nowIso,
      subtasks: subtasks.map(([stTitle, done], idx) => ({
        id: generateId(),
        task_id: id,
        user_id: userId,
        title: stTitle,
        is_completed: done,
        position: idx,
        created_at: nowIso,
      })),
    };
  };

  return [
    makeTask(
      "Finalize Supabase RLS policies & deploy",
      "Double check user isolation policies on tasks, subtasks, and categories before sharing live link.",
      "high",
      "in_progress",
      "Work",
      ["supabase", "security"],
      0,
      "none",
      [
        ["Run schema.sql in Supabase SQL Editor", true],
        ["Test signup & login from Android Chrome", false],
        ["Verify realtime task sync", false],
      ]
    ),
    makeTask(
      "Prepare Data Structures revision notes",
      "Cover trees, graphs, and dynamic programming practice sets for upcoming exam.",
      "high",
      "todo",
      "Study",
      ["exam", "dsa"],
      1,
      "none",
      [
        ["Review BFS and DFS templates", false],
        ["Solve 5 DP problems", false],
      ]
    ),
    makeTask(
      "Morning 30-minute walk & stretching",
      "Keep daily movement streak going before checking notifications.",
      "low",
      "done",
      "Health",
      ["habit", "fitness"],
      0,
      "daily",
      [["Hydrate after walk", true]],
      0
    ),
    makeTask(
      "Organize monthly budget spreadsheet",
      "Track subscriptions, college expenses, and savings target.",
      "medium",
      "todo",
      "Personal",
      ["finance"],
      3,
      "monthly",
      [
        ["Download UPI statement", false],
        ["Update expense totals", false],
      ]
    ),
    makeTask(
      "Build responsive portfolio hero section",
      "Clean typography, fast mobile load, and accessible dark mode toggle.",
      "medium",
      "done",
      "Work",
      ["frontend", "ui"],
      -1,
      "none",
      [
        ["Add semantic HTML structure", true],
        ["Test on 360px viewport", true],
      ],
      1
    ),
    makeTask(
      "Submit internship application follow-up",
      "Follow up politely with the hiring team and attach latest GitHub link.",
      "high",
      "todo",
      "Work",
      ["career"],
      -1,
      "none",
      [["Proofread email draft", true]],
      undefined
    ),
    makeTask(
      "Watch TypeScript generics deep-dive",
      "Take notes on mapped types, infer, and utility patterns.",
      "low",
      "done",
      "Study",
      ["typescript"],
      -2,
      "none",
      [],
      2
    ),
    makeTask(
      "Weekly room & desk reset",
      "Clear clutter, organize cables, and plan next week's goals.",
      "low",
      "in_progress",
      "Personal",
      ["routine"],
      2,
      "weekly",
      [],
      undefined
    ),
  ];
}
