"use client";

import React, { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import type { Task } from "@/types/task";
import { cn } from "@/lib/utils";
import { PriorityBadge } from "@/components/Badges";
import { SplitText } from "@/components/motion/SplitText";

interface CalendarViewProps {
  onNewTaskForDate: (dateIso: string) => void;
  onEditTask: (task: Task) => void;
}

export function CalendarView({ onNewTaskForDate, onEditTask }: CalendarViewProps) {
  const { tasks, toggleTaskComplete } = useTaskFlow();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(new Date());

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.is_archived && !t.is_trashed && t.due_date),
    [tasks]
  );

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    const end = endOfWeek(endOfMonth(currentMonth));
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const tasksForSelectedDay = useMemo(
    () =>
      activeTasks.filter(
        (t) => t.due_date && isSameDay(new Date(t.due_date), selectedDay)
      ),
    [activeTasks, selectedDay]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SplitText
            text="Calendar"
            as="h1"
            mode="chars"
            className="text-2xl font-bold tracking-tight text-[var(--text)]"
          />
          <p className="text-sm text-[var(--text-muted)]">
            Tap any date to view deadlines or schedule a new task.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text)] hover:bg-[var(--surface-muted)]"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[130px] text-center text-sm font-semibold text-[var(--text)]">
            {format(currentMonth, "MMMM yyyy")}
          </span>
          <button
            type="button"
            onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text)] hover:bg-[var(--surface-muted)]"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCurrentMonth(now);
              setSelectedDay(now);
            }}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Month grid */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4 lg:col-span-2">
          <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--text-subtle)]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day) => {
              const dayTasks = activeTasks.filter(
                (t) => t.due_date && isSameDay(new Date(t.due_date), day)
              );
              const selected = isSameDay(day, selectedDay);
              const inMonth = isSameMonth(day, currentMonth);
              const today = isToday(day);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "flex min-h-[56px] flex-col items-start rounded-xl border p-1.5 text-left transition sm:min-h-[78px] sm:p-2",
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-transparent hover:bg-[var(--surface-muted)]",
                    !inMonth && "opacity-40"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                      today
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "text-[var(--text)]"
                    )}
                  >
                    {format(day, "d")}
                  </span>

                  <div className="mt-1 flex w-full flex-wrap gap-1">
                    {dayTasks.slice(0, 2).map((t) => (
                      <span
                        key={t.id}
                        className={cn(
                          "hidden w-full truncate rounded px-1 py-0.5 text-[10px] font-medium sm:block",
                          t.status === "done"
                            ? "bg-[var(--ok-soft)] text-[var(--ok)] line-through"
                            : t.priority === "high"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : "bg-[var(--surface-muted)] text-[var(--text)]"
                        )}
                      >
                        {t.title}
                      </span>
                    ))}
                    {dayTasks.length > 0 && (
                      <span className="flex gap-0.5 sm:hidden">
                        {dayTasks.slice(0, 3).map((t) => (
                          <span
                            key={t.id}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              t.priority === "high"
                                ? "bg-[var(--danger)]"
                                : t.status === "done"
                                ? "bg-[var(--ok)]"
                                : "bg-[var(--accent)]"
                            )}
                          />
                        ))}
                      </span>
                    )}
                    {dayTasks.length > 2 && (
                      <span className="hidden text-[10px] text-[var(--text-subtle)] sm:inline">
                        +{dayTasks.length - 2} more
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected day panel */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">
                {format(selectedDay, "EEEE, MMM d")}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {tasksForSelectedDay.length} task(s) scheduled
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNewTaskForDate(selectedDay.toISOString())}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {tasksForSelectedDay.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--text-subtle)]">
              No tasks due on this date.
            </p>
          ) : (
            <div className="space-y-2">
              {tasksForSelectedDay.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3"
                >
                  <input
                    type="checkbox"
                    checked={task.status === "done"}
                    onChange={() => toggleTaskComplete(task.id)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div
                      className={cn(
                        "truncate text-xs font-semibold",
                        task.status === "done"
                          ? "text-[var(--text-subtle)] line-through"
                          : "text-[var(--text)]"
                      )}
                    >
                      {task.title}
                    </div>
                    <div className="mt-1">
                      <PriorityBadge priority={task.priority} compact />
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
