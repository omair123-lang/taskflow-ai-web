"use client";

import React, { useMemo } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import type { Task, TaskStatus } from "@/types/task";
import { cn, formatDueDate, isTaskOverdue } from "@/lib/utils";
import { PriorityBadge } from "@/components/Badges";
import { SplitText } from "@/components/motion/SplitText";

interface KanbanViewProps {
  onNewTask: (status?: TaskStatus) => void;
  onEditTask: (task: Task) => void;
}

const COLUMNS: Array<{ id: TaskStatus; title: string; dot: string }> = [
  { id: "todo", title: "To Do", dot: "bg-[var(--text-subtle)]" },
  { id: "in_progress", title: "In Progress", dot: "bg-[var(--accent)]" },
  { id: "done", title: "Done", dot: "bg-[var(--ok)]" },
];

function KanbanCard({
  task,
  categoryName,
  onEdit,
  onMove,
}: {
  task: Task;
  categoryName?: string;
  onEdit: () => void;
  onMove: (status: TaskStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;
  const overdue = isTaskOverdue(task);
  const idx = COLUMNS.findIndex((c) => c.id === task.status);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "cursor-grab touch-none rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3.5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-[var(--accent)]/45 hover:shadow-lg hover:shadow-black/10 active:cursor-grabbing",
        isDragging && "z-30 opacity-90 shadow-2xl ring-2 ring-[var(--accent)]"
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <PriorityBadge priority={task.priority} compact />
        {categoryName && (
          <span className="truncate text-[11px] font-medium text-[var(--text-subtle)]">
            {categoryName}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onEdit();
        }}
        className={cn(
          "block w-full text-left text-sm font-semibold hover:text-[var(--accent)]",
          task.status === "done" ? "text-[var(--text-subtle)] line-through" : "text-[var(--text)]"
        )}
      >
        {task.title}
      </button>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">{task.description}</p>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-[11px]">
        <span className={overdue ? "font-semibold text-[var(--danger)]" : "text-[var(--text-muted)]"}>
          {formatDueDate(task.due_date)}
        </span>

        {/* Mobile-friendly quick move buttons */}
        <div className="flex items-center gap-1">
          {idx > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMove(COLUMNS[idx - 1].id);
              }}
              className="rounded-md bg-[var(--surface-muted)] p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
              title={`Move to ${COLUMNS[idx - 1].title}`}
              aria-label={`Move to ${COLUMNS[idx - 1].title}`}
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
          )}
          {idx < COLUMNS.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMove(COLUMNS[idx + 1].id);
              }}
              className="rounded-md bg-[var(--surface-muted)] p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
              title={`Move to ${COLUMNS[idx + 1].title}`}
              aria-label={`Move to ${COLUMNS[idx + 1].title}`}
            >
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  id,
  title,
  dot,
  tasks,
  categoryMap,
  onAdd,
  onEdit,
  onMove,
}: {
  id: TaskStatus;
  title: string;
  dot: string;
  tasks: Task[];
  categoryMap: Map<string, string>;
  onAdd: () => void;
  onEdit: (task: Task) => void;
  onMove: (taskId: string, status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[300px] flex-col rounded-2xl border bg-[var(--surface-muted)]/60 p-3 transition",
        isOver ? "border-[var(--accent)] ring-2 ring-[var(--accent-soft)]" : "border-[var(--border)]"
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${dot}`} />
          <h2 className="text-sm font-semibold text-[var(--text)]">{title}</h2>
          <span className="rounded-md bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
          aria-label={`Add task to ${title}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5">
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            categoryName={task.category_id ? categoryMap.get(task.category_id) : undefined}
            onEdit={() => onEdit(task)}
            onMove={(status) => onMove(task.id, status)}
          />
        ))}
        {tasks.length === 0 && (
          <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-xs text-[var(--text-subtle)]">
            Drop tasks here
          </div>
        )}
      </div>
    </div>
  );
}

export function KanbanView({ onNewTask, onEditTask }: KanbanViewProps) {
  const { tasks, categories, moveTaskStatus, notify } = useTaskFlow();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.is_archived && !t.is_trashed),
    [tasks]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const targetStatus = over.id as TaskStatus;
    if (!["todo", "in_progress", "done"].includes(targetStatus)) return;
    const task = activeTasks.find((t) => t.id === active.id);
    if (!task || task.status === targetStatus) return;
    await moveTaskStatus(task.id, targetStatus);
    notify(`Moved to ${targetStatus.replace("_", " ")}.`, "success");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SplitText
            text="Kanban Board"
            as="h1"
            mode="chars"
            className="text-2xl font-bold tracking-tight text-[var(--text)]"
          />
          <p className="text-sm text-[var(--text-muted)]">
            Drag cards across columns or use arrow buttons on mobile.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNewTask("todo")}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              id={col.id}
              title={col.title}
              dot={col.dot}
              tasks={activeTasks.filter((t) => t.status === col.id)}
              categoryMap={categoryMap}
              onAdd={() => onNewTask(col.id)}
              onEdit={onEditTask}
              onMove={moveTaskStatus}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
