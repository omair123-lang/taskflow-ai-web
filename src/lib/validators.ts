import { z } from "zod";

export const taskInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(240, "Task title must be under 240 characters"),
  description: z.string().max(2000).optional().default(""),
  status: z.enum(["todo", "in_progress", "done"]).optional().default("todo"),
  priority: z.enum(["high", "medium", "low"]).optional().default("medium"),
  category_id: z.string().nullable().optional().default(null),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  due_date: z.string().nullable().optional().default(null),
  reminder_at: z.string().nullable().optional().default(null),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]).optional().default("none"),
  subtasks: z.array(z.string().trim().min(1).max(200)).max(15).optional().default([]),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(50, "Category name must be under 50 characters"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Valid hex color required"),
});

export const authSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().trim().max(80).optional(),
});

export const aiParseSchema = z.object({
  prompt: z.string().trim().min(2, "Enter a task description").max(600),
  language: z.enum(["english", "hinglish", "hindi"]).optional().default("english"),
  categories: z.array(z.string()).optional().default([]),
});

export const aiBreakdownSchema = z.object({
  title: z.string().trim().min(2).max(240),
  description: z.string().max(1500).optional().default(""),
  language: z.enum(["english", "hinglish", "hindi"]).optional().default("english"),
});

export const aiPlanSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string(),
        priority: z.enum(["high", "medium", "low"]),
        status: z.enum(["todo", "in_progress", "done"]),
        due_date: z.string().nullable(),
      })
    )
    .max(50),
  language: z.enum(["english", "hinglish", "hindi"]).optional().default("english"),
  dailyGoal: z.number().min(1).max(50).optional().default(5),
});
