"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "@supabase/supabase-js";
import type {
  AiLanguage,
  Category,
  Subtask,
  Task,
  TaskInput,
  TaskStatus,
  ThemeMode,
  UserProfile,
} from "@/types/task";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { assetUrl, generateId, getNextRecurringDate } from "@/lib/utils";
import { createSampleDataset } from "@/lib/sample-data";

export interface ToastItem {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

interface AiStatusInfo {
  geminiConfigured: boolean;
  supabaseConfigured: boolean;
  model: string;
}

const STORAGE_KEYS = {
  tasks: "taskflow_ai_tasks_v1",
  categories: "taskflow_ai_categories_v1",
  profile: "taskflow_ai_profile_v1",
  reminded: "taskflow_ai_reminded_ids_v1",
};

const LOCAL_USER_ID = "local-workspace-user";

const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat-personal", user_id: LOCAL_USER_ID, name: "Personal", color: "#0F766E", created_at: new Date().toISOString() },
  { id: "cat-work", user_id: LOCAL_USER_ID, name: "Work", color: "#2563EB", created_at: new Date().toISOString() },
  { id: "cat-study", user_id: LOCAL_USER_ID, name: "Study", color: "#D97706", created_at: new Date().toISOString() },
  { id: "cat-health", user_id: LOCAL_USER_ID, name: "Health", color: "#059669", created_at: new Date().toISOString() },
];

const DEFAULT_PROFILE: UserProfile = {
  id: LOCAL_USER_ID,
  email: "local@taskflow.app",
  full_name: "My Workspace",
  avatar_url: "",
  theme: "system",
  daily_goal: 5,
  notifications_enabled: false,
  ai_language: "hinglish",
};

interface TaskFlowContextValue {
  tasks: Task[];
  categories: Category[];
  profile: UserProfile;
  session: Session | null;
  authMode: "supabase" | "local";
  isSupabaseReady: boolean;
  aiStatus: AiStatusInfo;
  isLoading: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  toasts: ToastItem[];
  resolvedTheme: "light" | "dark";
  // Toast
  notify: (message: string, type?: ToastItem["type"]) => void;
  dismissToast: (id: string) => void;
  // Theme & Profile
  setTheme: (theme: ThemeMode) => void;
  updateProfile: (patch: Partial<Pick<UserProfile, "full_name" | "daily_goal" | "notifications_enabled" | "ai_language" | "theme">>) => Promise<void>;
  // Auth
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string; message?: string }>;
  signOut: () => Promise<void>;
  // Tasks
  createTask: (input: TaskInput) => Promise<Task | null>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  toggleTaskComplete: (id: string) => Promise<void>;
  moveTaskStatus: (id: string, status: TaskStatus) => Promise<void>;
  archiveTask: (id: string, archived: boolean) => Promise<void>;
  trashTask: (id: string) => Promise<void>;
  restoreTask: (id: string) => Promise<void>;
  deleteTaskPermanently: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  reorderTasks: (orderedIds: string[]) => Promise<void>;
  // Subtasks
  addSubtask: (taskId: string, title: string) => Promise<void>;
  addMultipleSubtasks: (taskId: string, titles: string[]) => Promise<void>;
  toggleSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  deleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  // Categories
  createCategory: (name: string, color: string) => Promise<Category | null>;
  deleteCategory: (id: string) => Promise<void>;
  // Utilities
  loadSampleTasks: () => Promise<void>;
  clearAllLocalData: () => Promise<void>;
  refreshData: () => Promise<void>;
}

const TaskFlowContext = createContext<TaskFlowContextValue | null>(null);

export function TaskFlowProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({
    geminiConfigured: false,
    supabaseConfigured: isSupabaseConfigured,
    model: "smart-local",
  });

  const remindedIdsRef = useRef<Set<string>>(new Set());
  const usingCloud = Boolean(supabase && session?.user);

  const notify = useCallback((message: string, type: ToastItem["type"] = "info") => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist local cache whenever tasks/categories/profile update in local mode
  const saveLocalCache = useCallback(
    (nextTasks: Task[], nextCategories: Category[], nextProfile: UserProfile) => {
      if (typeof window === "undefined") return;
      try {
        localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(nextTasks));
        localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(nextCategories));
        localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(nextProfile));
      } catch {
        // Ignore quota errors
      }
    },
    []
  );

  // Load theme preference and apply class on <html>
  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = (mode: ThemeMode) => {
      const dark = mode === "dark" || (mode === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      setResolvedTheme(dark ? "dark" : "light");
    };

    applyTheme(profile.theme);
    const handler = () => {
      if (profile.theme === "system") applyTheme("system");
    };
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [profile.theme]);

  // Service worker registration & online status listener
  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => setIsOnline(navigator.onLine));
    const onOnline = () => {
      setIsOnline(true);
      notify("Back online — changes synced.", "success");
    };
    const onOffline = () => {
      setIsOnline(false);
      notify("You are offline — changes stay saved on device.", "info");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(assetUrl("/sw.js")).catch(() => {});
    }

    try {
      const storedReminded = localStorage.getItem(STORAGE_KEYS.reminded);
      if (storedReminded) {
        remindedIdsRef.current = new Set(JSON.parse(storedReminded) as string[]);
      }
    } catch {
      // ignore
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [notify]);

  // Fetch safe AI/Supabase configuration flags from server (skip on static export)
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_STATIC_EXPORT === "true") return;
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setAiStatus(data);
      })
      .catch(() => {});
  }, []);

  // Load local data from localStorage
  const loadLocalData = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const savedTasks = localStorage.getItem(STORAGE_KEYS.tasks);
      const savedCategories = localStorage.getItem(STORAGE_KEYS.categories);
      const savedProfile = localStorage.getItem(STORAGE_KEYS.profile);

      if (savedTasks) setTasks(JSON.parse(savedTasks) as Task[]);
      else setTasks([]);

      if (savedCategories) {
        const parsedCats = JSON.parse(savedCategories) as Category[];
        setCategories(parsedCats.length > 0 ? parsedCats : DEFAULT_CATEGORIES);
      } else {
        setCategories(DEFAULT_CATEGORIES);
      }

      if (savedProfile) {
        setProfile({ ...DEFAULT_PROFILE, ...(JSON.parse(savedProfile) as Partial<UserProfile>) });
      }
    } catch {
      setTasks([]);
      setCategories(DEFAULT_CATEGORIES);
    }
  }, []);

  // Fetch authenticated user data from Supabase PostgreSQL
  const fetchCloudData = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      setIsSyncing(true);
      try {
        const [profileRes, catRes, taskRes, subtaskRes] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
          supabase.from("categories").select("*").order("created_at", { ascending: true }),
          supabase
            .from("tasks")
            .select("*")
            .order("position", { ascending: true })
            .order("created_at", { ascending: false }),
          supabase.from("subtasks").select("*").order("position", { ascending: true }),
        ]);

        if (taskRes.error) throw taskRes.error;

        const subtasksByTask = new Map<string, Subtask[]>();
        ((subtaskRes.data ?? []) as Subtask[]).forEach((st) => {
          const list = subtasksByTask.get(st.task_id) ?? [];
          list.push(st);
          subtasksByTask.set(st.task_id, list);
        });

        const mergedTasks: Task[] = ((taskRes.data ?? []) as Omit<Task, "subtasks">[]).map((t) => ({
          ...t,
          tags: Array.isArray(t.tags) ? t.tags : [],
          subtasks: subtasksByTask.get(t.id) ?? [],
        }));

        const nextCategories =
          catRes.data && catRes.data.length > 0 ? (catRes.data as Category[]) : DEFAULT_CATEGORIES;

        setTasks(mergedTasks);
        setCategories(nextCategories);

        if (profileRes.data) {
          const nextProfile: UserProfile = {
            id: profileRes.data.id,
            email: profileRes.data.email || "",
            full_name: profileRes.data.full_name || "User",
            avatar_url: profileRes.data.avatar_url || "",
            theme: (profileRes.data.theme as ThemeMode) || "system",
            daily_goal: Number(profileRes.data.daily_goal) || 5,
            notifications_enabled: Boolean(profileRes.data.notifications_enabled),
            ai_language: (profileRes.data.ai_language as AiLanguage) || "hinglish",
          };
          setProfile(nextProfile);
          saveLocalCache(mergedTasks, nextCategories, nextProfile);
        } else {
          saveLocalCache(mergedTasks, nextCategories, profile);
        }
      } catch (err) {
        console.error(err);
        notify("Could not sync with Supabase — showing cached data.", "error");
        loadLocalData();
      } finally {
        setIsSyncing(false);
      }
    },
    [supabase, saveLocalCache, profile, notify, loadLocalData]
  );

  // Initialize Auth & initial data load
  useEffect(() => {
    let mounted = true;
    async function init() {
      loadLocalData();
      if (!supabase) {
        if (mounted) setIsLoading(false);
        return;
      }

      const {
        data: { session: activeSession },
      } = await supabase.auth.getSession();

      if (!mounted) return;
      setSession(activeSession);

      if (activeSession?.user) {
        await fetchCloudData(activeSession.user.id);
      }
      if (mounted) setIsLoading(false);
    }

    init();

    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        fetchCloudData(nextSession.user.id);
      } else {
        loadLocalData();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Realtime Supabase PostgreSQL subscription
  useEffect(() => {
    if (!supabase || !session?.user) return;
    const channel = supabase
      .channel(`taskflow-sync-${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        () => {
          fetchCloudData(session.user.id);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subtasks" },
        () => {
          fetchCloudData(session.user.id);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        () => {
          fetchCloudData(session.user.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, session, fetchCloudData]);

  // Browser notification reminder watcher
  useEffect(() => {
    if (!profile.notifications_enabled || typeof window === "undefined") return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const checkReminders = () => {
      const now = Date.now();
      tasks.forEach((task) => {
        if (!task.reminder_at || task.status === "done" || task.is_trashed || task.is_archived) {
          return;
        }
        if (remindedIdsRef.current.has(task.id)) return;
        const reminderTime = new Date(task.reminder_at).getTime();
        if (reminderTime <= now && now - reminderTime < 30 * 60 * 1000) {
          new Notification("TaskFlow AI Reminder", {
            body: task.title,
            icon: assetUrl("/icons/icon-192.png"),
          });
          remindedIdsRef.current.add(task.id);
          try {
            localStorage.setItem(
              STORAGE_KEYS.reminded,
              JSON.stringify(Array.from(remindedIdsRef.current))
            );
          } catch {
            // ignore
          }
        }
      });
    };

    checkReminders();
    const timer = setInterval(checkReminders, 30000);
    return () => clearInterval(timer);
  }, [tasks, profile.notifications_enabled]);

  // Sync local storage when in local mode
  useEffect(() => {
    if (!isLoading && !usingCloud) {
      saveLocalCache(tasks, categories, profile);
    }
  }, [tasks, categories, profile, isLoading, usingCloud, saveLocalCache]);

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      setProfile((prev) => ({ ...prev, theme }));
      if (usingCloud && supabase && session?.user) {
        supabase.from("profiles").update({ theme }).eq("id", session.user.id).then();
      }
    },
    [usingCloud, supabase, session]
  );

  const updateProfile = useCallback(
    async (
      patch: Partial<
        Pick<UserProfile, "full_name" | "daily_goal" | "notifications_enabled" | "ai_language" | "theme">
      >
    ) => {
      setProfile((prev) => ({ ...prev, ...patch }));
      if (usingCloud && supabase && session?.user) {
        const { error } = await supabase
          .from("profiles")
          .update(patch)
          .eq("id", session.user.id);
        if (error) {
          notify("Could not update profile in Supabase.", "error");
          return;
        }
      }
      notify("Settings saved.", "success");
    },
    [usingCloud, supabase, session, notify]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return { error: "Supabase keys are not configured yet." };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      notify("Welcome back!", "success");
      return {};
    },
    [supabase, notify]
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      if (!supabase) return { error: "Supabase keys are not configured yet." };
      const { error, data } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) return { error: error.message };
      if (!data.session) {
        return { message: "Account created! Check your email to confirm and then sign in." };
      }
      notify("Account created and signed in!", "success");
      return {};
    },
    [supabase, notify]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(DEFAULT_PROFILE);
    loadLocalData();
    notify("Signed out.", "info");
  }, [supabase, loadLocalData, notify]);

  const createTask = useCallback(
    async (input: TaskInput): Promise<Task | null> => {
      const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
      const nowIso = new Date().toISOString();
      const taskId = generateId();

      const subtaskRows: Subtask[] = (input.subtasks ?? [])
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title, idx) => ({
          id: generateId(),
          task_id: taskId,
          user_id: userId,
          title,
          is_completed: false,
          position: idx,
          created_at: nowIso,
        }));

      const newTask: Task = {
        id: taskId,
        user_id: userId,
        category_id: input.category_id ?? null,
        title: input.title.trim(),
        description: input.description?.trim() ?? "",
        status: input.status ?? "todo",
        priority: input.priority ?? "medium",
        tags: input.tags ?? [],
        due_date: input.due_date ?? null,
        reminder_at: input.reminder_at ?? null,
        recurrence: input.recurrence ?? "none",
        position: 0,
        is_archived: false,
        is_trashed: false,
        trashed_at: null,
        completed_at: input.status === "done" ? nowIso : null,
        created_at: nowIso,
        updated_at: nowIso,
        subtasks: subtaskRows,
      };

      setTasks((prev) => [newTask, ...prev]);

      if (usingCloud && supabase && session?.user) {
        const { error } = await supabase.from("tasks").insert({
          id: newTask.id,
          user_id: userId,
          category_id: newTask.category_id,
          title: newTask.title,
          description: newTask.description,
          status: newTask.status,
          priority: newTask.priority,
          tags: newTask.tags,
          due_date: newTask.due_date,
          reminder_at: newTask.reminder_at,
          recurrence: newTask.recurrence,
          position: 0,
          is_archived: false,
          is_trashed: false,
          completed_at: newTask.completed_at,
        });
        if (error) {
          setTasks((prev) => prev.filter((t) => t.id !== newTask.id));
          notify(`Failed to save task: ${error.message}`, "error");
          return null;
        }
        if (subtaskRows.length > 0) {
          await supabase.from("subtasks").insert(
            subtaskRows.map((s) => ({
              id: s.id,
              task_id: s.task_id,
              user_id: userId,
              title: s.title,
              is_completed: s.is_completed,
              position: s.position,
            }))
          );
        }
      }

      notify("Task added!", "success");
      return newTask;
    },
    [usingCloud, session, supabase, notify]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      const nowIso = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...patch, updated_at: nowIso } : t))
      );

      if (usingCloud && supabase) {
        const dbPatch = { ...patch } as Record<string, unknown>;
        delete dbPatch.subtasks;
        dbPatch.updated_at = nowIso;
        const { error } = await supabase.from("tasks").update(dbPatch).eq("id", id);
        if (error) {
          notify(`Update failed: ${error.message}`, "error");
          if (session?.user) fetchCloudData(session.user.id);
        }
      }
    },
    [usingCloud, supabase, notify, session, fetchCloudData]
  );

  const toggleTaskComplete = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (!target) return;

      const completing = target.status !== "done";
      const nextStatus: TaskStatus = completing ? "done" : "todo";
      const completedAt = completing ? new Date().toISOString() : null;

      await updateTask(id, { status: nextStatus, completed_at: completedAt });

      // Automatically schedule next occurrence for recurring tasks
      if (completing && target.recurrence !== "none") {
        const nextDue = getNextRecurringDate(target.due_date, target.recurrence);
        await createTask({
          title: target.title,
          description: target.description,
          priority: target.priority,
          category_id: target.category_id,
          tags: target.tags,
          due_date: nextDue,
          recurrence: target.recurrence,
          status: "todo",
          subtasks: target.subtasks.map((s) => s.title),
        });
        notify(`Next ${target.recurrence} task scheduled!`, "info");
      } else {
        notify(completing ? "Task completed!" : "Task reopened.", completing ? "success" : "info");
      }
    },
    [tasks, updateTask, createTask, notify]
  );

  const moveTaskStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      const completedAt = status === "done" ? new Date().toISOString() : null;
      await updateTask(id, { status, completed_at: completedAt });
    },
    [updateTask]
  );

  const archiveTask = useCallback(
    async (id: string, archived: boolean) => {
      await updateTask(id, { is_archived: archived, is_trashed: false });
      notify(archived ? "Task archived." : "Task restored from archive.", "info");
    },
    [updateTask, notify]
  );

  const trashTask = useCallback(
    async (id: string) => {
      await updateTask(id, {
        is_trashed: true,
        is_archived: false,
        trashed_at: new Date().toISOString(),
      });
      notify("Moved to Trash.", "info");
    },
    [updateTask, notify]
  );

  const restoreTask = useCallback(
    async (id: string) => {
      await updateTask(id, { is_trashed: false, is_archived: false, trashed_at: null });
      notify("Task restored!", "success");
    },
    [updateTask, notify]
  );

  const deleteTaskPermanently = useCallback(
    async (id: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (usingCloud && supabase) {
        const { error } = await supabase.from("tasks").delete().eq("id", id);
        if (error) notify(`Delete failed: ${error.message}`, "error");
      }
      notify("Task deleted permanently.", "info");
    },
    [usingCloud, supabase, notify]
  );

  const emptyTrash = useCallback(async () => {
    const trashedIds = tasks.filter((t) => t.is_trashed).map((t) => t.id);
    if (trashedIds.length === 0) return;
    setTasks((prev) => prev.filter((t) => !t.is_trashed));
    if (usingCloud && supabase) {
      await supabase.from("tasks").delete().in("id", trashedIds);
    }
    notify(`Emptied ${trashedIds.length} trashed tasks.`, "success");
  }, [tasks, usingCloud, supabase, notify]);

  const reorderTasks = useCallback(
    async (orderedIds: string[]) => {
      const posMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      setTasks((prev) =>
        prev
          .map((t) => (posMap.has(t.id) ? { ...t, position: posMap.get(t.id)! } : t))
          .sort((a, b) => a.position - b.position)
      );

      if (usingCloud && supabase) {
        await Promise.all(
          orderedIds.map((id, idx) => supabase.from("tasks").update({ position: idx }).eq("id", id))
        );
      }
    },
    [usingCloud, supabase]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
      const task = tasks.find((t) => t.id === taskId);
      const st: Subtask = {
        id: generateId(),
        task_id: taskId,
        user_id: userId,
        title: clean,
        is_completed: false,
        position: task?.subtasks.length ?? 0,
        created_at: new Date().toISOString(),
      };
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, st] } : t))
      );
      if (usingCloud && supabase) {
        await supabase.from("subtasks").insert({
          id: st.id,
          task_id: st.task_id,
          user_id: userId,
          title: st.title,
          is_completed: false,
          position: st.position,
        });
      }
    },
    [usingCloud, session, tasks, supabase]
  );

  const addMultipleSubtasks = useCallback(
    async (taskId: string, titles: string[]) => {
      const clean = titles.map((t) => t.trim()).filter(Boolean);
      if (clean.length === 0) return;
      const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
      const task = tasks.find((t) => t.id === taskId);
      const startPos = task?.subtasks.length ?? 0;
      const rows: Subtask[] = clean.map((title, idx) => ({
        id: generateId(),
        task_id: taskId,
        user_id: userId,
        title,
        is_completed: false,
        position: startPos + idx,
        created_at: new Date().toISOString(),
      }));

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, ...rows] } : t))
      );

      if (usingCloud && supabase) {
        await supabase.from("subtasks").insert(
          rows.map((s) => ({
            id: s.id,
            task_id: s.task_id,
            user_id: userId,
            title: s.title,
            is_completed: false,
            position: s.position,
          }))
        );
      }
      notify(`Added ${rows.length} subtasks!`, "success");
    },
    [usingCloud, session, tasks, supabase, notify]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      let nextVal = false;
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            subtasks: t.subtasks.map((s) => {
              if (s.id !== subtaskId) return s;
              nextVal = !s.is_completed;
              return { ...s, is_completed: nextVal };
            }),
          };
        })
      );

      if (usingCloud && supabase) {
        await supabase.from("subtasks").update({ is_completed: nextVal }).eq("id", subtaskId);
      }
    },
    [usingCloud, supabase]
  );

  const deleteSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) } : t
        )
      );
      if (usingCloud && supabase) {
        await supabase.from("subtasks").delete().eq("id", subtaskId);
      }
    },
    [usingCloud, supabase]
  );

  const createCategory = useCallback(
    async (name: string, color: string): Promise<Category | null> => {
      const clean = name.trim();
      if (!clean) return null;
      const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
      const cat: Category = {
        id: generateId(),
        user_id: userId,
        name: clean,
        color,
        created_at: new Date().toISOString(),
      };
      setCategories((prev) => [...prev, cat]);

      if (usingCloud && supabase) {
        const { error } = await supabase.from("categories").insert({
          id: cat.id,
          user_id: userId,
          name: cat.name,
          color: cat.color,
        });
        if (error) {
          setCategories((prev) => prev.filter((c) => c.id !== cat.id));
          notify(error.message, "error");
          return null;
        }
      }
      notify(`Category "${clean}" created.`, "success");
      return cat;
    },
    [usingCloud, session, supabase, notify]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      setTasks((prev) => prev.map((t) => (t.category_id === id ? { ...t, category_id: null } : t)));
      if (usingCloud && supabase) {
        await supabase.from("categories").delete().eq("id", id);
      }
      notify("Category removed.", "info");
    },
    [usingCloud, supabase, notify]
  );

  const loadSampleTasks = useCallback(async () => {
    const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
    const samples = createSampleDataset(userId, categories);
    setTasks((prev) => [...samples, ...prev]);

    if (usingCloud && supabase) {
      for (const t of samples) {
        await supabase.from("tasks").insert({
          id: t.id,
          user_id: userId,
          category_id: t.category_id,
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          tags: t.tags,
          due_date: t.due_date,
          recurrence: t.recurrence,
          completed_at: t.completed_at,
          is_archived: false,
          is_trashed: false,
          position: 0,
        });
        if (t.subtasks.length > 0) {
          await supabase.from("subtasks").insert(
            t.subtasks.map((s) => ({
              id: s.id,
              task_id: s.task_id,
              user_id: userId,
              title: s.title,
              is_completed: s.is_completed,
              position: s.position,
            }))
          );
        }
      }
    }
    notify("Loaded sample tasks to explore!", "success");
  }, [usingCloud, session, categories, supabase, notify]);

  const clearAllLocalData = useCallback(async () => {
    if (usingCloud && supabase && session?.user) {
      await supabase.from("tasks").delete().eq("user_id", session.user.id);
    }
    setTasks([]);
    if (!usingCloud && typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEYS.tasks);
    }
    notify("All tasks cleared.", "info");
  }, [usingCloud, supabase, session, notify]);

  const refreshData = useCallback(async () => {
    if (usingCloud && session?.user) {
      await fetchCloudData(session.user.id);
      notify("Synced with Supabase.", "success");
    } else {
      loadLocalData();
      notify("Workspace refreshed.", "info");
    }
  }, [usingCloud, session, fetchCloudData, loadLocalData, notify]);

  const value: TaskFlowContextValue = {
    tasks,
    categories,
    profile,
    session,
    authMode: usingCloud ? "supabase" : "local",
    isSupabaseReady: isSupabaseConfigured,
    aiStatus,
    isLoading,
    isOnline,
    isSyncing,
    toasts,
    resolvedTheme,
    notify,
    dismissToast,
    setTheme,
    updateProfile,
    signIn,
    signUp,
    signOut,
    createTask,
    updateTask,
    toggleTaskComplete,
    moveTaskStatus,
    archiveTask,
    trashTask,
    restoreTask,
    deleteTaskPermanently,
    emptyTrash,
    reorderTasks,
    addSubtask,
    addMultipleSubtasks,
    toggleSubtask,
    deleteSubtask,
    createCategory,
    deleteCategory,
    loadSampleTasks,
    clearAllLocalData,
    refreshData,
  };

  return <TaskFlowContext.Provider value={value}>{children}</TaskFlowContext.Provider>;
}

export function useTaskFlow() {
  const ctx = useContext(TaskFlowContext);
  if (!ctx) throw new Error("useTaskFlow must be used inside TaskFlowProvider");
  return ctx;
}
