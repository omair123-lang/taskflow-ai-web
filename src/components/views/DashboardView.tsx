"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  Layers,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format, isSameDay, subDays } from "date-fns";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import type { AppView, Task } from "@/types/task";
import { formatDueDate, isTaskDueToday, isTaskOverdue } from "@/lib/utils";
import { PriorityBadge } from "@/components/Badges";
import { motion } from "framer-motion";
import { SplitText } from "@/components/motion/SplitText";
import { MotionCard } from "@/components/motion/MotionCard";

interface DashboardViewProps {
  onNavigate: (view: AppView) => void;
  onNewTask: () => void;
  onEditTask: (task: Task) => void;
}

export function DashboardView({ onNavigate, onNewTask, onEditTask }: DashboardViewProps) {
  const { tasks, profile, toggleTaskComplete, loadSampleTasks } = useTaskFlow();

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.is_archived && !t.is_trashed),
    [tasks]
  );

  const stats = useMemo(() => {
    const total = activeTasks.length;
    const completed = activeTasks.filter((t) => t.status === "done").length;
    const pending = activeTasks.filter((t) => t.status !== "done").length;
    const overdue = activeTasks.filter((t) => isTaskOverdue(t)).length;
    const todayTasks = activeTasks.filter((t) => isTaskDueToday(t));
    const completedToday = activeTasks.filter(
      (t) => t.completed_at && isSameDay(new Date(t.completed_at), new Date())
    ).length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      pending,
      overdue,
      todayTasks,
      completedToday,
      completionPct,
    };
  }, [activeTasks]);

  // Last 7 days productivity chart
  const weeklyData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const day = subDays(new Date(), i);
      const completed = tasks.filter(
        (t) => t.completed_at && isSameDay(new Date(t.completed_at), day)
      ).length;
      const created = tasks.filter((t) => isSameDay(new Date(t.created_at), day)).length;
      days.push({
        day: format(day, "EEE"),
        completed,
        created,
      });
    }
    return days;
  }, [tasks]);

  // Priority breakdown chart
  const priorityData = useMemo(() => {
    const high = activeTasks.filter((t) => t.priority === "high" && t.status !== "done").length;
    const medium = activeTasks.filter((t) => t.priority === "medium" && t.status !== "done").length;
    const low = activeTasks.filter((t) => t.priority === "low" && t.status !== "done").length;
    return [
      { name: "High", value: high, color: "#DC2626" },
      { name: "Medium", value: medium, color: "#D97706" },
      { name: "Low", value: low, color: "#059669" },
    ].filter((d) => d.value > 0);
  }, [activeTasks]);

  const goalProgress = Math.min(100, Math.round((stats.completedToday / Math.max(1, profile.daily_goal)) * 100));

  const focusList = useMemo(() => {
    return activeTasks
      .filter((t) => t.status !== "done")
      .sort((a, b) => {
        const overdueA = isTaskOverdue(a) ? 1 : 0;
        const overdueB = isTaskOverdue(b) ? 1 : 0;
        if (overdueA !== overdueB) return overdueB - overdueA;
        const w = { high: 3, medium: 2, low: 1 };
        return w[b.priority] - w[a.priority];
      })
      .slice(0, 5);
  }, [activeTasks]);

  const metricCards = [
    {
      label: "Total Tasks",
      value: stats.total,
      icon: Layers,
      tone: "text-[var(--text)]",
      hint: `${stats.pending} active`,
    },
    {
      label: "Completed",
      value: stats.completed,
      icon: CheckCircle2,
      tone: "text-[var(--ok)]",
      hint: `${stats.completionPct}% done`,
    },
    {
      label: "Pending",
      value: stats.pending,
      icon: CircleDot,
      tone: "text-[var(--accent)]",
      hint: `${stats.todayTasks.length} due today`,
    },
    {
      label: "Overdue",
      value: stats.overdue,
      icon: AlertTriangle,
      tone: stats.overdue > 0 ? "text-[var(--danger)]" : "text-[var(--text-muted)]",
      hint: stats.overdue > 0 ? "Needs attention" : "All caught up",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SplitText
            text={format(new Date(), "EEEE, MMM d")}
            as="h1"
            mode="chars"
            className="text-2xl font-bold tracking-tight text-[var(--text)]"
          />
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            {stats.total === 0
              ? "Your workspace is ready. Create your first task or load sample tasks."
              : `${stats.completedToday}/${profile.daily_goal} daily goal completed · ${stats.completionPct}% overall progress`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onNavigate("ai")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 px-3.5 py-2 text-sm font-medium text-[var(--text)] transition hover:border-[var(--accent)]/50 hover:bg-[var(--surface-muted)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            AI Planner
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onNewTask}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] shadow-sm transition hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            New Task
          </motion.button>
        </div>
      </div>

      {/* Empty state */}
      {tasks.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center sm:p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <TrendingUp className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-[var(--text)]">
            Start with zero clutter
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-muted)]">
            No fake production data is preloaded. Add your own real task, try the AI natural language creator, or load optional sample tasks to preview charts &amp; Kanban.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              Create First Task
            </button>
            <button
              type="button"
              onClick={loadSampleTasks}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
            >
              Load Sample Tasks
            </button>
          </div>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metricCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <MotionCard key={card.label} delay={index * 0.05} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-muted)]">{card.label}</span>
                <Icon className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${card.tone}`} />
              </div>
              <div className={`mt-2 text-2xl font-bold tabular-nums sm:text-3xl ${card.tone}`}>
                {card.value}
              </div>
              <div className="mt-1 text-xs text-[var(--text-subtle)]">{card.hint}</div>
            </MotionCard>
          );
        })}
      </div>

      {/* Charts & goal row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Weekly productivity chart */}
        <MotionCard delay={0.18} lift={-2} className="p-4 sm:p-5 lg:col-span-2">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Weekly Productivity</h2>
              <p className="text-xs text-[var(--text-muted)]">Tasks created vs completed (last 7 days)</p>
            </div>
            <div className="flex shrink-0 items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" />
                Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--border-strong)]" />
                Created
              </span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "var(--text-muted)" }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "var(--text-subtle)" }}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-muted)" }}
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: 12,
                    fontSize: 12,
                    color: "var(--text)",
                  }}
                  labelStyle={{ color: "var(--text)", fontWeight: 600 }}
                  itemStyle={{ color: "var(--text)" }}
                />
                <Bar dataKey="created" name="Created" fill="var(--border-strong)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="completed" name="Completed" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </MotionCard>

        {/* Daily Goal & Priority Mix */}
        <div className="flex flex-col gap-4">
          <MotionCard delay={0.22} lift={-2} className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text)]">Daily Goal</h2>
              <span className="text-xs font-semibold tabular-nums text-[var(--accent)]">
                {stats.completedToday}/{profile.daily_goal}
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                style={{ width: `${goalProgress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {goalProgress >= 100
                ? "Daily goal hit! Great consistency today."
                : `${Math.max(0, profile.daily_goal - stats.completedToday)} more task(s) to reach your goal.`}
            </p>
          </MotionCard>

          <MotionCard delay={0.26} lift={-2} className="flex-1 p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-[var(--text)]">Open by Priority</h2>
            {priorityData.length === 0 ? (
              <div className="flex h-36 items-center justify-center text-xs text-[var(--text-subtle)]">
                No open tasks yet
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-4">
                <div className="h-32 w-32 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={priorityData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={30}
                        outerRadius={50}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {priorityData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--border)",
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2">
                  {priorityData.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-[var(--text-muted)]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: entry.color }}
                        />
                        {entry.name}
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--text)]">
                        {entry.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </MotionCard>
        </div>
      </div>

      {/* Focus / Today's Queue */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold text-[var(--text)]">Priority Focus Queue</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("tasks")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {focusList.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-subtle)]">
            Nothing pending right now. Enjoy the calm!
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {focusList.map((task) => {
              const overdue = isTaskOverdue(task);
              return (
                <motion.div
                  key={task.id}
                  whileHover={{ x: 4 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[var(--surface-muted)]/60"
                >
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(task.id)}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-strong)] transition hover:border-[var(--accent)]"
                    aria-label={`Complete ${task.title}`}
                  />
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium text-[var(--text)]">
                      {task.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className={overdue ? "font-semibold text-[var(--danger)]" : ""}>
                        {overdue ? "Overdue · " : ""}
                        {formatDueDate(task.due_date)}
                      </span>
                      {task.subtasks.length > 0 && (
                        <span>
                          {task.subtasks.filter((s) => s.is_completed).length}/{task.subtasks.length} steps
                        </span>
                      )}
                    </div>
                  </button>
                  <PriorityBadge priority={task.priority} compact />
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
