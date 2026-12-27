"use client";

import React from "react";
import { Flag } from "lucide-react";
import type { Priority, TaskStatus } from "@/types/task";
import { cn } from "@/lib/utils";

export function PriorityBadge({ priority, compact = false }: { priority: Priority; compact?: boolean }) {
  const styles: Record<Priority, string> = {
    high: "bg-[var(--danger-soft)] text-[var(--danger)]",
    medium: "bg-[var(--warn-soft)] text-[var(--warn)]",
    low: "bg-[var(--ok-soft)] text-[var(--ok)]",
  };
  const label: Record<Priority, string> = {
    high: "High",
    medium: "Med",
    low: "Low",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide capitalize",
        styles[priority]
      )}
    >
      <Flag className="h-2.5 w-2.5" />
      {compact ? label[priority] : priority}
    </span>
  );
}

export function StatusPill({ status }: { status: TaskStatus }) {
  const styles: Record<TaskStatus, string> = {
    todo: "bg-[var(--surface-muted)] text-[var(--text-muted)]",
    in_progress: "bg-[var(--accent-soft)] text-[var(--accent)]",
    done: "bg-[var(--ok-soft)] text-[var(--ok)]",
  };
  const labels: Record<TaskStatus, string> = {
    todo: "To Do",
    in_progress: "In Progress",
    done: "Done",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold",
        styles[status]
      )}
    >
      {labels[status]}
    </span>
  );
}
