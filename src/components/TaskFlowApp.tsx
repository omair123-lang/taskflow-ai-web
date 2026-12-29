"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Archive,
  Calendar,
  CheckSquare,
  Kanban,
  Keyboard,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import Image from "next/image";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import type { AppView, Task, TaskStatus } from "@/types/task";
import { assetUrl, cn } from "@/lib/utils";
import { DashboardView } from "@/components/views/DashboardView";
import { TasksView } from "@/components/views/TasksView";
import { KanbanView } from "@/components/views/KanbanView";
import { CalendarView } from "@/components/views/CalendarView";
import { AiAssistantView } from "@/components/views/AiAssistantView";
import { CollectionView } from "@/components/views/CollectionView";
import { SettingsView } from "@/components/views/SettingsView";
import { TaskModal } from "@/components/TaskModal";
import { ToastContainer } from "@/components/ToastContainer";
import { ShortcutsModal } from "@/components/ShortcutsModal";
import { InteractiveBackground } from "@/components/motion/InteractiveBackground";

const PRIMARY_NAV: Array<{ id: AppView; label: string; shortLabel: string; icon: React.ElementType }> = [
  { id: "dashboard", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { id: "tasks", label: "My Tasks", shortLabel: "Tasks", icon: CheckSquare },
  { id: "kanban", label: "Kanban Board", shortLabel: "Board", icon: Kanban },
  { id: "calendar", label: "Calendar", shortLabel: "Plan", icon: Calendar },
  { id: "ai", label: "AI Assistant", shortLabel: "AI", icon: Sparkles },
];

const SECONDARY_NAV: Array<{ id: AppView; label: string; icon: React.ElementType }> = [
  { id: "archive", label: "Archive", icon: Archive },
  { id: "trash", label: "Trash", icon: Trash2 },
  { id: "settings", label: "Settings", icon: Settings },
];

export function TaskFlowApp() {
  const {
    tasks,
    profile,
    authMode,
    isOnline,
    isSyncing,
    pendingSyncCount,
    isLoading,
    resolvedTheme,
    setTheme,
    refreshData,
  } = useTaskFlow();

  const [view, setView] = useState<AppView>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>("todo");
  const [defaultDueDate, setDefaultDueDate] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const editingTask = useMemo(
    () => (editingTaskId ? tasks.find((t) => t.id === editingTaskId) ?? null : null),
    [editingTaskId, tasks]
  );

  const counts = useMemo(() => {
    const active = tasks.filter((t) => !t.is_archived && !t.is_trashed && t.status !== "done").length;
    const archived = tasks.filter((t) => t.is_archived && !t.is_trashed).length;
    const trashed = tasks.filter((t) => t.is_trashed).length;
    return { active, archived, trashed };
  }, [tasks]);

  const openNewTask = (status: TaskStatus = "todo", dueDate: string | null = null) => {
    setEditingTaskId(null);
    setDefaultStatus(status);
    setDefaultDueDate(dueDate);
    setModalOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTaskId(task.id);
    setModalOpen(true);
  };

  const navigate = (next: AppView) => {
    setView(next);
    setMobileMenuOpen(false);
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        setModalOpen(false);
        setShortcutsOpen(false);
        setMobileMenuOpen(false);
        return;
      }

      if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === "n") {
        e.preventDefault();
        openNewTask();
      } else if (k === "/") {
        e.preventDefault();
        setView("tasks");
        setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (k === "t") {
        toggleTheme();
      } else if (k === "?") {
        setShortcutsOpen(true);
      } else if (k === "1") setView("dashboard");
      else if (k === "2") setView("tasks");
      else if (k === "3") setView("kanban");
      else if (k === "4") setView("calendar");
      else if (k === "5") setView("ai");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 py-4">
        <button
          type="button"
          onClick={() => navigate("dashboard")}
          className="flex items-center gap-2.5 text-left"
        >
          <Image
            src={assetUrl("/icons/icon-192.png")}
            alt="TaskFlow AI logo"
            width={34}
            height={34}
            unoptimized
            className="h-[34px] w-[34px] shrink-0 rounded-xl object-cover shadow-sm"
          />
          <div>
            <div className="text-sm font-bold tracking-tight text-[var(--text)]">TaskFlow AI</div>
            <div className="text-[10px] font-medium text-[var(--text-subtle)]">
              {authMode === "supabase" ? "Supabase Cloud" : "Free Local Mode"}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1 text-[var(--text-muted)] md:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Quick Create */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            openNewTask();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      {/* Primary Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1" aria-label="Primary navigation">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 450, damping: 28 }}
              className={cn(
                "relative flex w-full items-center justify-between overflow-hidden rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "text-[var(--accent)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)]/80 hover:text-[var(--text)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[var(--accent-soft)]"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.id === "tasks" && counts.active > 0 && (
                <span className="relative z-10 rounded-md bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                  {counts.active}
                </span>
              )}
            </motion.button>
          );
        })}

        <div className="my-3 border-t border-[var(--border)]" />

        {SECONDARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          const badge =
            item.id === "archive"
              ? counts.archived
              : item.id === "trash"
              ? counts.trashed
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition",
                active
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {badge > 0 && (
                <span className="rounded-md bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer status & controls */}
      <div className="border-t border-[var(--border)] p-3">
        <div className="mb-2 flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-[var(--text-muted)]">
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-[var(--ok)]" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-[var(--warn)]" />
            )}
            {isOnline
              ? pendingSyncCount > 0
                ? `${pendingSyncCount} syncing`
                : "Online"
              : pendingSyncCount > 0
              ? `Offline (${pendingSyncCount})`
              : "Offline"}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={refreshData}
              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
              title="Sync / Refresh"
              aria-label="Sync data"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
            </button>
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hidden rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)] sm:inline-flex"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("settings")}
          className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--surface-muted)]"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
            {(profile.full_name || "U").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-[var(--text)]">
              {profile.full_name}
            </div>
            <div className="truncate text-[11px] text-[var(--text-subtle)]">
              {authMode === "supabase" ? profile.email : "Offline-ready workspace"}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <div className="flex flex-col items-center gap-3">
          <Image
            src={assetUrl("/icons/icon-192.png")}
            alt="TaskFlow AI"
            width={44}
            height={44}
            unoptimized
            className="h-11 w-11 rounded-2xl object-cover"
          />
          <p className="text-sm font-medium text-[var(--text-muted)]">Loading TaskFlow AI...</p>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <InteractiveBackground theme={resolvedTheme} />

        {/* Desktop Sidebar */}
        <aside className="sticky top-0 z-20 hidden h-screen w-[252px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md md:block">
          {renderSidebarContent()}
        </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="relative z-10 h-full w-[264px] border-r border-[var(--border)] bg-[var(--surface)] shadow-2xl"
            >
              {renderSidebarContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/85 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text)] hover:bg-[var(--surface-muted)]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Image
                src={assetUrl("/icons/icon-192.png")}
                alt="TaskFlow AI"
                width={26}
                height={26}
                unoptimized
                className="h-[26px] w-[26px] shrink-0 rounded-lg object-cover"
              />
              <span className="text-sm font-bold text-[var(--text)]">TaskFlow AI</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              aria-label="Toggle theme"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => openNewTask()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]"
              aria-label="New Task"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable View */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 md:py-7 md:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              {view === "dashboard" && (
                <DashboardView
                  onNavigate={navigate}
                  onNewTask={() => openNewTask()}
                  onEditTask={openEditTask}
                />
              )}
              {view === "tasks" && (
                <TasksView
                  onNewTask={() => openNewTask()}
                  onEditTask={openEditTask}
                  searchInputRef={searchInputRef}
                />
              )}
              {view === "kanban" && (
                <KanbanView
                  onNewTask={(status) => openNewTask(status)}
                  onEditTask={openEditTask}
                />
              )}
              {view === "calendar" && (
                <CalendarView
                  onNewTaskForDate={(dateIso) => openNewTask("todo", dateIso)}
                  onEditTask={openEditTask}
                />
              )}
              {view === "ai" && <AiAssistantView />}
              {view === "archive" && <CollectionView mode="archive" />}
              {view === "trash" && <CollectionView mode="trash" />}
              {view === "settings" && <SettingsView />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Thumb-Friendly Bottom Nav */}
        <nav
          aria-label="Mobile bottom navigation"
          className="pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--surface)]/85 px-2 pt-2 backdrop-blur-md md:hidden"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => navigate(item.id)}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition-colors",
                  active ? "text-[var(--accent)]" : "text-[var(--text-subtle)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 32 }}
                    className="absolute inset-x-2 -top-2 h-0.5 rounded-full bg-[var(--accent)]"
                  />
                )}
                <Icon className="h-5 w-5" />
                {item.shortLabel}
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Modals & Toasts */}
      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingTask={editingTask}
        defaultStatus={defaultStatus}
        defaultDueDate={defaultDueDate}
      />
      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ToastContainer />
    </div>
    </MotionConfig>
  );
}
