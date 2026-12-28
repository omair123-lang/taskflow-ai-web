import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  addDays,
  addMonths,
  addWeeks,
  format,
  isBefore,
  isPast,
  isToday,
  isTomorrow,
  parseISO,
  startOfDay,
} from "date-fns";
import type { Priority, Recurrence, Task } from "@/types/task";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function assetUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${normalized}`;
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function isTaskOverdue(task: Pick<Task, "due_date" | "status" | "is_archived" | "is_trashed">): boolean {
  if (!task.due_date || task.status === "done" || task.is_archived || task.is_trashed) {
    return false;
  }
  const due = parseISO(task.due_date);
  return isBefore(due, startOfDay(new Date())) || (isToday(due) && false && isPast(due));
}

export function isTaskDueToday(task: Pick<Task, "due_date" | "is_archived" | "is_trashed">): boolean {
  if (!task.due_date || task.is_archived || task.is_trashed) return false;
  return isToday(parseISO(task.due_date));
}

export function formatDueDate(dateStr: string | null): string {
  if (!dateStr) return "No due date";
  const date = parseISO(dateStr);
  if (isToday(date)) return "Today";
  if (isTomorrow(date)) return "Tomorrow";
  return format(date, "MMM d, yyyy");
}

export function formatTimeInput(dateStr: string | null): string {
  if (!dateStr) return "";
  try {
    return format(parseISO(dateStr), "yyyy-MM-dd");
  } catch {
    return "";
  }
}

export function formatDateTimeLocal(dateStr: string | null): string {
  if (!dateStr) return "";
  try {
    return format(parseISO(dateStr), "yyyy-MM-dd'T'HH:mm");
  } catch {
    return "";
  }
}

export function getNextRecurringDate(dateStr: string | null, recurrence: Recurrence): string | null {
  if (recurrence === "none") return null;
  const base = dateStr ? parseISO(dateStr) : new Date();
  if (recurrence === "daily") return addDays(base, 1).toISOString();
  if (recurrence === "weekly") return addWeeks(base, 1).toISOString();
  if (recurrence === "monthly") return addMonths(base, 1).toISOString();
  return null;
}

export function getCsvSafeValue(value: string): string {
  const escaped = value.replaceAll('"', '""');
  return `"${escaped}"`;
}

export const CATEGORY_COLORS = [
  "#0F766E",
  "#2563EB",
  "#D97706",
  "#059669",
  "#DC2626",
  "#0284C7",
  "#65A30D",
  "#475569",
];
