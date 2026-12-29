"use client";

import React, { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FileText,
  LogOut,
  Moon,
  Plus,
  Sun,
  Monitor,
  Trash2,
  User,
} from "lucide-react";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import { authSchema, categorySchema } from "@/lib/validators";
import { assetUrl, CATEGORY_COLORS } from "@/lib/utils";
import { exportTasksToCSV, exportTasksToPDF } from "@/lib/export";
import type { AiLanguage, ThemeMode } from "@/types/task";
import { SplitText } from "@/components/motion/SplitText";

export function SettingsView() {
  const {
    tasks,
    categories,
    profile,
    session,
    authMode,
    isSupabaseReady,
    aiStatus,
    setTheme,
    updateProfile,
    signIn,
    signUp,
    signOut,
    createCategory,
    deleteCategory,
    loadSampleTasks,
    clearAllLocalData,
    notify,
  } = useTaskFlow();

  const [fullName, setFullName] = useState(profile.full_name);
  const [dailyGoal, setDailyGoal] = useState(profile.daily_goal);
  const [aiLang, setAiLang] = useState<AiLanguage>(profile.ai_language);

  // Category creation
  const [catName, setCatName] = useState("");
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0]);

  // Auth form
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      full_name: fullName.trim() || "My Workspace",
      daily_goal: Math.min(50, Math.max(1, Number(dailyGoal) || 5)),
      ai_language: aiLang,
    });
  };

  const handleToggleNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      notify("Browser notifications are not supported on this device.", "error");
      return;
    }

    if (!profile.notifications_enabled) {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        await updateProfile({ notifications_enabled: true });
        new Notification("TaskFlow AI", {
          body: "Reminders enabled successfully!",
          icon: assetUrl("/icons/icon-192.png"),
        });
      } else {
        notify("Notification permission was denied.", "error");
      }
    } else {
      await updateProfile({ notifications_enabled: false });
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = categorySchema.safeParse({ name: catName, color: catColor });
    if (!valid.success) {
      notify(valid.error.issues[0]?.message || "Invalid category", "error");
      return;
    }
    const created = await createCategory(valid.data.name, valid.data.color);
    if (created) {
      setCatName("");
      setCatColor(CATEGORY_COLORS[(categories.length + 1) % CATEGORY_COLORS.length]);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    const check = authSchema.safeParse({
      email,
      password,
      fullName: isSignUp ? authFullName : undefined,
    });
    if (!check.success) {
      setAuthError(check.error.issues[0]?.message || "Invalid credentials");
      return;
    }
    setAuthLoading(true);
    try {
      if (isSignUp) {
        const res = await signUp(email, password, authFullName || email.split("@")[0]);
        if (res.error) setAuthError(res.error);
        else if (res.message) setAuthMessage(res.message);
      } else {
        const res = await signIn(email, password);
        if (res.error) setAuthError(res.error);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <SplitText
          text="Settings & Account"
          as="h1"
          mode="chars"
          className="text-2xl font-bold tracking-tight text-[var(--text)]"
        />
        <p className="text-sm text-[var(--text-muted)]">
          Manage your profile, free-tier Supabase sync, theme, categories, and exports.
        </p>
      </div>

      {/* System status strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">
              {authMode === "supabase"
                ? "Supabase PostgreSQL Connected"
                : isSupabaseReady
                ? "Supabase Ready (Sign In)"
                : "Local Browser Storage Mode"}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {authMode === "supabase"
                ? session?.user.email
                : "Data persists on this device until you connect Supabase."}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">
              {aiStatus.geminiConfigured ? "Gemini API Connected" : "Smart Local AI Active"}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {aiStatus.geminiConfigured
                ? `Model: ${aiStatus.model} (server-side only)`
                : "Add GEMINI_API_KEY (free tier) to enable live Gemini."}
            </div>
          </div>
        </div>
      </div>

      {/* Supabase Auth card */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <User className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--text)]">Supabase Authentication</h2>
        </div>

        {authMode === "supabase" && session?.user ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-[var(--text)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--ok)]" />
              Signed in as <strong>{session.user.email}</strong>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : isSupabaseReady ? (
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authError && (
              <div className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                {authError}
              </div>
            )}
            {authMessage && (
              <div className="rounded-lg bg-[var(--ok-soft)] px-3 py-2 text-xs text-[var(--ok)]">
                {authMessage}
              </div>
            )}
            {isSignUp && (
              <input
                type="text"
                value={authFullName}
                onChange={(e) => setAuthFullName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--text)]"
              />
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--text)]"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--text)]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp((v) => !v);
                  setAuthError(null);
                  setAuthMessage(null);
                }}
                className="text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                {isSignUp ? "Already have an account? Sign In" : "Need an account? Sign Up"}
              </button>
              <button
                type="submit"
                disabled={authLoading}
                className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-fg)]"
              >
                {authLoading ? "Please wait..." : isSignUp ? "Create Account" : "Sign In"}
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Abhi app <strong>100% Free Local Mode</strong> mein chal raha hai. Jab aap free Supabase project banakar{" "}
            <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5 font-mono">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            aur{" "}
            <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5 font-mono">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            add karoge, yahan real Sign Up / Login aur PostgreSQL real-time sync automatic active ho jayega.
          </p>
        )}
      </div>

      {/* Appearance & Preferences */}
      <form
        onSubmit={handleSavePreferences}
        className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
      >
        <h2 className="text-sm font-semibold text-[var(--text)]">Workspace Preferences</h2>

        <div>
          <span className="mb-2 block text-xs font-semibold text-[var(--text-muted)]">Theme</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["light", "Light", Sun],
                ["dark", "Dark", Moon],
                ["system", "System", Monitor],
              ] as Array<[ThemeMode, string, React.ElementType]>
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  profile.theme === mode
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="pref-name" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              Display Name
            </label>
            <input
              id="pref-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>
          <div>
            <label htmlFor="pref-goal" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              Daily Task Goal
            </label>
            <input
              id="pref-goal"
              type="number"
              min={1}
              max={50}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>
          <div>
            <label htmlFor="pref-lang" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              AI Response Language
            </label>
            <select
              id="pref-lang"
              value={aiLang}
              onChange={(e) => setAiLang(e.target.value as AiLanguage)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="hinglish">Hinglish</option>
              <option value="english">English</option>
              <option value="hindi">Hindi</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={handleToggleNotifications}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
            {profile.notifications_enabled ? "Reminders: ON" : "Enable Reminders"}
          </button>

          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            Save Preferences
          </button>
        </div>
      </form>

      {/* Categories manager */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text)]">Categories</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)]"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: cat.color }}
              />
              {cat.name}
              <button
                type="button"
                onClick={() => deleteCategory(cat.id)}
                className="text-[var(--text-subtle)] hover:text-[var(--danger)]"
                aria-label={`Delete ${cat.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="New category name"
            className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)]"
          />
          <input
            type="color"
            value={catColor}
            onChange={(e) => setCatColor(e.target.value)}
            className="h-9 w-12 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent p-0.5"
            aria-label="Category color"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </div>

      {/* Data & Export */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text)]">Data &amp; Export</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (tasks.length === 0) return notify("No tasks to export.", "info");
              exportTasksToCSV(tasks, categories);
              notify("CSV downloaded!", "success");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              if (tasks.length === 0) return notify("No tasks to export.", "info");
              exportTasksToPDF(tasks, categories);
              notify("PDF report downloaded!", "success");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={loadSampleTasks}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            Load Sample Tasks
          </button>
          <button
            type="button"
            onClick={clearAllLocalData}
            className="rounded-xl bg-[var(--danger-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)] hover:opacity-90"
          >
            Clear All Tasks
          </button>
        </div>
      </div>
    </div>
  );
}
