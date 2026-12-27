export type Priority = "high" | "medium" | "low";
export type TaskStatus = "todo" | "in_progress" | "done";
export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export type ThemeMode = "light" | "dark" | "system";
export type AiLanguage = "english" | "hinglish" | "hindi";

export type AppView =
  | "dashboard"
  | "tasks"
  | "kanban"
  | "calendar"
  | "ai"
  | "archive"
  | "trash"
  | "settings";

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Subtask {
  id: string;
  task_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  position: number;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  tags: string[];
  due_date: string | null;
  reminder_at: string | null;
  recurrence: Recurrence;
  position: number;
  is_archived: boolean;
  is_trashed: boolean;
  trashed_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  subtasks: Subtask[];
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  theme: ThemeMode;
  daily_goal: number;
  notifications_enabled: boolean;
  ai_language: AiLanguage;
}

export interface TaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: Priority;
  category_id?: string | null;
  tags?: string[];
  due_date?: string | null;
  reminder_at?: string | null;
  recurrence?: Recurrence;
  subtasks?: string[];
}

export interface TaskFilters {
  search: string;
  priority: Priority | "all";
  status: TaskStatus | "all";
  categoryId: string | "all";
  tag: string | "all";
  dueScope: "all" | "today" | "upcoming" | "overdue" | "no_date";
  sortBy: "created" | "due_date" | "priority" | "title" | "position";
  sortDir: "asc" | "desc";
}

export interface AiParsedTask {
  title: string;
  description: string;
  priority: Priority;
  due_date: string | null;
  category_name: string;
  tags: string[];
  recurrence: Recurrence;
  subtasks: string[];
}

export interface AiPlanBlock {
  time_block: string;
  task_title: string;
  priority: Priority;
  reason: string;
  duration_minutes: number;
}

export interface AiRecommendation {
  title: string;
  detail: string;
  action_type: "focus" | "reschedule" | "breakdown" | "habit";
}
