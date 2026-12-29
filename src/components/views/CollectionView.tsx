"use client";

import React, { useMemo } from "react";
import { Archive, RotateCcw, Trash2 } from "lucide-react";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import { PriorityBadge } from "@/components/Badges";
import { formatDueDate } from "@/lib/utils";
import { SplitText } from "@/components/motion/SplitText";

export function CollectionView({ mode }: { mode: "archive" | "trash" }) {
  const { tasks, archiveTask, trashTask, restoreTask, deleteTaskPermanently, emptyTrash } =
    useTaskFlow();

  const items = useMemo(
    () =>
      tasks.filter((t) => (mode === "archive" ? t.is_archived && !t.is_trashed : t.is_trashed)),
    [tasks, mode]
  );

  const isTrash = mode === "trash";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SplitText
            text={isTrash ? "Trash" : "Archive"}
            as="h1"
            mode="chars"
            className="text-2xl font-bold tracking-tight text-[var(--text)]"
          />
          <p className="text-sm text-[var(--text-muted)]">
            {isTrash
              ? `${items.length} trashed task(s). Restore anytime or delete permanently.`
              : `${items.length} archived task(s).`}
          </p>
        </div>

        {isTrash && items.length > 0 && (
          <button
            type="button"
            onClick={emptyTrash}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--danger)] hover:opacity-90"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Empty Trash
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-4 py-14 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-subtle)]">
            {isTrash ? <Trash2 className="h-5 w-5" /> : <Archive className="h-5 w-5" />}
          </div>
          <p className="text-sm font-medium text-[var(--text)]">
            {isTrash ? "Trash is empty" : "No archived tasks"}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((task) => (
            <div
              key={task.id}
              className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[var(--text)]">
                    {task.title}
                  </span>
                  <PriorityBadge priority={task.priority} compact />
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Due: {formatDueDate(task.due_date)}
                  {task.tags.length > 0 ? ` · #${task.tags.join(" #")}` : ""}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => (isTrash ? restoreTask(task.id) : archiveTask(task.id, false))}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() =>
                    isTrash ? deleteTaskPermanently(task.id) : trashTask(task.id)
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--danger-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:opacity-90"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {isTrash ? "Delete" : "Trash"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
