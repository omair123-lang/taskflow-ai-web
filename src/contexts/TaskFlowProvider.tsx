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
import {
  applyPendingOpsToTasks,
  enqueueSyncOp,
  getRetryDelayMs,
  loadSyncQueue,
  saveSyncQueue,
  type NewSyncOp,
  type SyncOperation,
} from "@/lib/offline-queue";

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
  pendingSyncCount: number;
  toasts: ToastItem[];
  resolvedTheme: "light" | "dark";
  // Toast
  notify: (message: string, type?: ToastItem["type"]) => void;
  dismissToast: (id: string) => void;
  // Theme & Profile
  setTheme: (theme: ThemeMode) => void;
  updateProfile: (
    patch: Partial<
      Pick<UserProfile, "full_name" | "daily_goal" | "notifications_enabled" | "ai_language" | "theme">
    >
  ) => Promise<void>;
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
  updateSubtask: (taskId: string, subtaskId: string, title: string) => Promise<void>;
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

function stripSubtasks(task: Task): Omit<Task, "subtasks"> {
  const { subtasks, ...rest } = task;
  void subtasks;
  return rest;
}

export function TaskFlowProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({
    geminiConfigured: false,
    supabaseConfigured: isSupabaseConfigured,
    model: "smart-local",
  });

  const remindedIdsRef = useRef<Set<string>>(new Set());
  const profileRef = useRef<UserProfile>(DEFAULT_PROFILE);
  const tasksRef = useRef<Task[]>([]);
  const queueRef = useRef<SyncOperation[]>([]);
  const flushingRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLoadedUserRef = useRef<string | null>(null);

  const usingCloud = Boolean(supabase && session?.user);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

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

  // Persist local cache scoped by user when authenticated or shared key in local mode
  const getCacheKeys = useCallback((userId: string | null) => {
    if (!userId || userId === LOCAL_USER_ID) return STORAGE_KEYS;
    return {
      tasks: `${STORAGE_KEYS.tasks}:${userId}`,
      categories: `${STORAGE_KEYS.categories}:${userId}`,
      profile: `${STORAGE_KEYS.profile}:${userId}`,
      reminded: `${STORAGE_KEYS.reminded}:${userId}`,
    };
  }, []);

  const saveCache = useCallback(
    (userId: string | null, nextTasks: Task[], nextCategories: Category[], nextProfile: UserProfile) => {
      if (typeof window === "undefined") return;
      const keys = getCacheKeys(userId);
      try {
        localStorage.setItem(keys.tasks, JSON.stringify(nextTasks));
        localStorage.setItem(keys.categories, JSON.stringify(nextCategories));
        localStorage.setItem(keys.profile, JSON.stringify(nextProfile));
      } catch {
        // Ignore quota errors
      }
    },
    [getCacheKeys]
  );

  const loadCache = useCallback(
    (userId: string | null) => {
      if (typeof window === "undefined") return;
      const keys = getCacheKeys(userId);
      try {
        const savedTasks = localStorage.getItem(keys.tasks);
        const savedCategories = localStorage.getItem(keys.categories);
        const savedProfile = localStorage.getItem(keys.profile);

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
    },
    [getCacheKeys]
  );

  const queueOp = useCallback((userId: string, op: NewSyncOp) => {
    const nextQueue = enqueueSyncOp(queueRef.current, op);
    queueRef.current = nextQueue;
    saveSyncQueue(userId, nextQueue);
    setPendingSyncCount(nextQueue.length);
  }, []);

  const executeSingleOp = useCallback(
    async (op: SyncOperation): Promise<{ error: string | null }> => {
      if (!supabase) return { error: "Supabase not configured" };

      if (op.kind === "upsert_task") {
        const { error } = await supabase.from("tasks").upsert(op.payload, { onConflict: "id" });
        return { error: error?.message ?? null };
      }
      if (op.kind === "update_task") {
        const { error } = await supabase.from("tasks").update(op.patch).eq("id", op.taskId);
        return { error: error?.message ?? null };
      }
      if (op.kind === "delete_task") {
        const { error } = await supabase.from("tasks").delete().eq("id", op.taskId);
        return { error: error?.message ?? null };
      }
      if (op.kind === "upsert_subtask") {
        const { error } = await supabase.from("subtasks").upsert(op.payload, { onConflict: "id" });
        return { error: error?.message ?? null };
      }
      if (op.kind === "update_subtask") {
        const { error } = await supabase.from("subtasks").update(op.patch).eq("id", op.subtaskId);
        return { error: error?.message ?? null };
      }
      if (op.kind === "delete_subtask") {
        const { error } = await supabase.from("subtasks").delete().eq("id", op.subtaskId);
        return { error: error?.message ?? null };
      }
      if (op.kind === "upsert_category") {
        const { error } = await supabase
          .from("categories")
          .upsert(op.payload, { onConflict: "id" });
        return { error: error?.message ?? null };
      }
      if (op.kind === "delete_category") {
        const { error } = await supabase.from("categories").delete().eq("id", op.categoryId);
        return { error: error?.message ?? null };
      }
      const { error } = await supabase.from("profiles").update(op.patch).eq("id", op.userId);
      return { error: error?.message ?? null };
    },
    [supabase]
  );

  const flushSyncQueueRef = useRef<(userId: string) => Promise<void>>(async () => {});

  const flushSyncQueue = useCallback(
    async (userId: string) => {
      if (!supabase || flushingRef.current) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;

      const currentQueue = loadSyncQueue(userId);
      queueRef.current = currentQueue;
      setPendingSyncCount(currentQueue.length);
      if (currentQueue.length === 0) return;

      flushingRef.current = true;
      setIsSyncing(true);
      const remaining: SyncOperation[] = [];
      let syncedCount = 0;

      try {
        for (const op of currentQueue) {
          const { error } = await executeSingleOp(op);
          if (error) {
            remaining.push({ ...op, attempts: op.attempts + 1 });
          } else {
            syncedCount += 1;
          }
        }

        queueRef.current = remaining;
        saveSyncQueue(userId, remaining);
        setPendingSyncCount(remaining.length);

        if (syncedCount > 0 && remaining.length === 0) {
          notify(`Synced ${syncedCount} offline change(s) to Supabase.`, "success");
        } else if (remaining.length > 0) {
          const maxAttempts = Math.max(...remaining.map((r) => r.attempts));
          if (maxAttempts <= 5) {
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            const delay = getRetryDelayMs(maxAttempts - 1);
            retryTimerRef.current = setTimeout(() => {
              flushSyncQueueRef.current(userId);
            }, delay);
          }
        }
      } finally {
        flushingRef.current = false;
        setIsSyncing(false);
      }
    },
    [supabase, executeSingleOp, notify]
  );

  useEffect(() => {
    flushSyncQueueRef.current = flushSyncQueue;
  }, [flushSyncQueue]);

  // Apply theme preference on <html>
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
      const userId = session?.user?.id;
      if (supabase && userId) {
        flushSyncQueue(userId);
      } else {
        notify("Back online — changes saved.", "success");
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      notify("You are offline — changes will sync automatically when online.", "info");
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
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [notify, session, supabase, flushSyncQueue]);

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

  // Fetch authenticated user data from Supabase PostgreSQL (merges pending offline ops on top)
  const fetchCloudData = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      setIsSyncing(true);
      try {
        const pendingQueue = loadSyncQueue(userId);
        queueRef.current = pendingQueue;
        setPendingSyncCount(pendingQueue.length);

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
        if (subtaskRes.error) throw subtaskRes.error;
        if (catRes.error) throw catRes.error;

        const subtasksByTask = new Map<string, Subtask[]>();
        ((subtaskRes.data ?? []) as Subtask[]).forEach((st) => {
          const list = subtasksByTask.get(st.task_id) ?? [];
          list.push(st);
          subtasksByTask.set(st.task_id, list);
        });

        const serverTasks: Task[] = ((taskRes.data ?? []) as Omit<Task, "subtasks">[]).map((t) => ({
          ...t,
          tags: Array.isArray(t.tags) ? t.tags : [],
          subtasks: subtasksByTask.get(t.id) ?? [],
        }));

        const mergedTasks = applyPendingOpsToTasks(serverTasks, pendingQueue);
        const nextCategories =
          catRes.data && catRes.data.length > 0 ? (catRes.data as Category[]) : DEFAULT_CATEGORIES;

        setTasks(mergedTasks);
        setCategories(nextCategories);

        let nextProfile = profileRef.current;
        if (profileRes.data) {
          nextProfile = {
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
        }

        saveCache(userId, mergedTasks, nextCategories, nextProfile);

        if (pendingQueue.length > 0 && navigator.onLine) {
          void flushSyncQueueRef.current(userId);
        }
      } catch (err) {
        console.error("Supabase sync error:", err);
        notify("Offline or Supabase unavailable — using cached data.", "info");
        loadCache(userId);
      } finally {
        setIsSyncing(false);
      }
    },
    [supabase, saveCache, loadCache, notify]
  );

  // Initialize Auth & initial data load (guarded against double-fetch)
  useEffect(() => {
    let mounted = true;
    async function init() {
      loadCache(null);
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
        lastLoadedUserRef.current = activeSession.user.id;
        loadCache(activeSession.user.id);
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
      const nextUid = nextSession?.user?.id ?? null;
      if (nextUid && lastLoadedUserRef.current !== nextUid) {
        lastLoadedUserRef.current = nextUid;
        loadCache(nextUid);
        void fetchCloudData(nextUid);
      } else if (!nextUid && lastLoadedUserRef.current !== null) {
        lastLoadedUserRef.current = null;
        queueRef.current = [];
        setPendingSyncCount(0);
        loadCache(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchCloudData, loadCache]);

  // Realtime Supabase PostgreSQL subscription (stable — won't churn on theme edits)
  useEffect(() => {
    if (!supabase || !session?.user) return;
    const uid = session.user.id;
    const channel = supabase
      .channel(`taskflow-sync-${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        void fetchCloudData(uid);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "subtasks" }, () => {
        void fetchCloudData(uid);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, () => {
        void fetchCloudData(uid);
      })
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

  // Always persist cache locally (BOTH local mode AND signed-in cloud mode) so refresh never loses offline work
  useEffect(() => {
    if (isLoading) return;
    const uid = usingCloud && session?.user ? session.user.id : null;
    saveCache(uid, tasks, categories, profile);
  }, [tasks, categories, profile, isLoading, usingCloud, session, saveCache]);

  // Helper: execute Supabase op immediately if online, else persist to retryable outbox
  const syncOrQueue = useCallback(
    async (op: NewSyncOp): Promise<boolean> => {
      if (!usingCloud || !supabase || !session?.user) return true;
      const userId = session.user.id;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        queueOp(userId, op);
        return false;
      }

      const fullOp: SyncOperation = {
        ...op,
        id: "live",
        attempts: 0,
        createdAt: Date.now(),
      };
      const { error } = await executeSingleOp(fullOp);
      if (error) {
        queueOp(userId, op);
        return false;
      }
      return true;
    },
    [usingCloud, supabase, session, queueOp, executeSingleOp]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      setProfile((prev) => ({ ...prev, theme }));
      if (usingCloud && supabase && session?.user) {
        void syncOrQueue({ kind: "update_profile", userId: session.user.id, patch: { theme } });
      }
    },
    [usingCloud, supabase, session, syncOrQueue]
  );

  const updateProfile = useCallback(
    async (
      patch: Partial<
        Pick<UserProfile, "full_name" | "daily_goal" | "notifications_enabled" | "ai_language" | "theme">
      >
    ) => {
      setProfile((prev) => ({ ...prev, ...patch }));
      if (usingCloud && supabase && session?.user) {
        const synced = await syncOrQueue({
          kind: "update_profile",
          userId: session.user.id,
          patch,
        });
        notify(synced ? "Settings saved." : "Saved offline — will sync when online.", "success");
        return;
      }
      notify("Settings saved.", "success");
    },
    [usingCloud, supabase, session, syncOrQueue, notify]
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
    if (queueRef.current.length > 0 && navigator.onLine && session?.user) {
      await flushSyncQueue(session.user.id);
    }
    await supabase.auth.signOut();
    lastLoadedUserRef.current = null;
    queueRef.current = [];
    setPendingSyncCount(0);
    setSession(null);
    setProfile(DEFAULT_PROFILE);
    loadCache(null);
    notify("Signed out.", "info");
  }, [supabase, session, flushSyncQueue, loadCache, notify]);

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
        const taskSynced = await syncOrQueue({
          kind: "upsert_task",
          taskId: newTask.id,
          payload: stripSubtasks(newTask),
        });
        for (const st of subtaskRows) {
          if (taskSynced) {
            await syncOrQueue({
              kind: "upsert_subtask",
              subtaskId: st.id,
              taskId: newTask.id,
              payload: st,
            });
          } else {
            queueOp(userId, {
              kind: "upsert_subtask",
              subtaskId: st.id,
              taskId: newTask.id,
              payload: st,
            });
          }
        }
        notify(taskSynced ? "Task added!" : "Task saved offline — will sync automatically.", "success");
      } else {
        notify("Task added!", "success");
      }

      return newTask;
    },
    [usingCloud, session, supabase, syncOrQueue, queueOp, notify]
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
        await syncOrQueue({
          kind: "update_task",
          taskId: id,
          patch: dbPatch as Partial<Omit<Task, "subtasks">>,
        });
      }
    },
    [usingCloud, supabase, syncOrQueue]
  );

  const toggleTaskComplete = useCallback(
    async (id: string) => {
      const target = tasksRef.current.find((t) => t.id === id);
      if (!target) return;

      const completing = target.status !== "done";
      const nextStatus: TaskStatus = completing ? "done" : "todo";
      const completedAt = completing ? new Date().toISOString() : null;

      await updateTask(id, { status: nextStatus, completed_at: completedAt });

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
    [updateTask, createTask, notify]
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
        await syncOrQueue({ kind: "delete_task", taskId: id });
      }
      notify("Task deleted permanently.", "info");
    },
    [usingCloud, supabase, syncOrQueue, notify]
  );

  const emptyTrash = useCallback(async () => {
    const trashedIds = tasksRef.current.filter((t) => t.is_trashed).map((t) => t.id);
    if (trashedIds.length === 0) return;
    setTasks((prev) => prev.filter((t) => !t.is_trashed));
    if (usingCloud && supabase) {
      for (const id of trashedIds) {
        await syncOrQueue({ kind: "delete_task", taskId: id });
      }
    }
    notify(`Emptied ${trashedIds.length} trashed tasks.`, "success");
  }, [usingCloud, supabase, syncOrQueue, notify]);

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
          orderedIds.map((id, idx) =>
            syncOrQueue({ kind: "update_task", taskId: id, patch: { position: idx } })
          )
        );
      }
    },
    [usingCloud, supabase, syncOrQueue]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
      const task = tasksRef.current.find((t) => t.id === taskId);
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
        await syncOrQueue({
          kind: "upsert_subtask",
          subtaskId: st.id,
          taskId: st.task_id,
          payload: st,
        });
      }
    },
    [usingCloud, session, supabase, syncOrQueue]
  );

  const addMultipleSubtasks = useCallback(
    async (taskId: string, titles: string[]) => {
      const clean = titles.map((t) => t.trim()).filter(Boolean);
      if (clean.length === 0) return;
      const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
      const task = tasksRef.current.find((t) => t.id === taskId);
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
        for (const st of rows) {
          await syncOrQueue({
            kind: "upsert_subtask",
            subtaskId: st.id,
            taskId: st.task_id,
            payload: st,
          });
        }
      }
      notify(`Added ${rows.length} subtasks!`, "success");
    },
    [usingCloud, session, supabase, syncOrQueue, notify]
  );

  const updateSubtask = useCallback(
    async (taskId: string, subtaskId: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, title: clean } : s)),
              }
            : t
        )
      );
      if (usingCloud && supabase) {
        await syncOrQueue({
          kind: "update_subtask",
          subtaskId,
          taskId,
          patch: { title: clean },
        });
      }
      notify("Subtask updated.", "success");
    },
    [usingCloud, supabase, syncOrQueue, notify]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      const targetTask = tasksRef.current.find((t) => t.id === taskId);
      const targetSub = targetTask?.subtasks.find((s) => s.id === subtaskId);
      if (!targetSub) return;
      const nextVal = !targetSub.is_completed;

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            subtasks: t.subtasks.map((s) =>
              s.id === subtaskId ? { ...s, is_completed: nextVal } : s
            ),
          };
        })
      );

      if (usingCloud && supabase) {
        await syncOrQueue({
          kind: "update_subtask",
          subtaskId,
          taskId,
          patch: { is_completed: nextVal },
        });
      }
    },
    [usingCloud, supabase, syncOrQueue]
  );

  const deleteSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) } : t
        )
      );
      if (usingCloud && supabase) {
        await syncOrQueue({ kind: "delete_subtask", subtaskId, taskId });
      }
    },
    [usingCloud, supabase, syncOrQueue]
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
        await syncOrQueue({
          kind: "upsert_category",
          categoryId: cat.id,
          payload: { id: cat.id, user_id: userId, name: cat.name, color: cat.color },
        });
      }
      notify(`Category "${clean}" created.`, "success");
      return cat;
    },
    [usingCloud, session, supabase, syncOrQueue, notify]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      setTasks((prev) => prev.map((t) => (t.category_id === id ? { ...t, category_id: null } : t)));
      if (usingCloud && supabase) {
        await syncOrQueue({ kind: "delete_category", categoryId: id });
      }
      notify("Category removed.", "info");
    },
    [usingCloud, supabase, syncOrQueue, notify]
  );

  const loadSampleTasks = useCallback(async () => {
    const userId = usingCloud && session?.user ? session.user.id : LOCAL_USER_ID;
    const samples = createSampleDataset(userId, categories);
    setTasks((prev) => [...samples, ...prev]);

    if (usingCloud && supabase) {
      for (const t of samples) {
        await syncOrQueue({
          kind: "upsert_task",
          taskId: t.id,
          payload: stripSubtasks(t),
        });
        for (const st of t.subtasks) {
          await syncOrQueue({
            kind: "upsert_subtask",
            subtaskId: st.id,
            taskId: t.id,
            payload: st,
          });
        }
      }
    }
    notify("Loaded sample tasks to explore!", "success");
  }, [usingCloud, session, categories, supabase, syncOrQueue, notify]);

  const clearAllLocalData = useCallback(async () => {
    const existingIds = tasksRef.current.map((t) => t.id);
    setTasks([]);
    if (usingCloud && supabase && session?.user) {
      for (const id of existingIds) {
        await syncOrQueue({ kind: "delete_task", taskId: id });
      }
    } else if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEYS.tasks);
    }
    notify("All tasks cleared.", "info");
  }, [usingCloud, supabase, session, syncOrQueue, notify]);

  const refreshData = useCallback(async () => {
    if (usingCloud && session?.user) {
      await flushSyncQueue(session.user.id);
      await fetchCloudData(session.user.id);
      notify(
        queueRef.current.length === 0
          ? "Synced with Supabase."
          : `${queueRef.current.length} change(s) still queued offline.`,
        queueRef.current.length === 0 ? "success" : "info"
      );
    } else {
      loadCache(null);
      notify("Workspace refreshed.", "info");
    }
  }, [usingCloud, session, flushSyncQueue, fetchCloudData, loadCache, notify]);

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
    pendingSyncCount,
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
    updateSubtask,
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
