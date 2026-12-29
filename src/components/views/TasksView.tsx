"use client";

import React, { useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileText,
  Filter,
  GripVertical,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import type { Priority, Task, TaskFilters, TaskStatus } from "@/types/task";
import { PRIORITY_WEIGHT, cn, formatDueDate, isTaskDueToday, isTaskOverdue } from "@/lib/utils";
import { PriorityBadge, StatusPill } from "@/components/Badges";
import { exportTasksToCSV, exportTasksToPDF } from "@/lib/export";
import { localBreakdownTask } from "@/lib/ai-fallback";
import { SplitText } from "@/components/motion/SplitText";

interface TasksViewProps {
  onNewTask: () => void;
  onEditTask: (task: Task) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

const DEFAULT_FILTERS: TaskFilters = {
  search: "",
  priority: "all",
  status: "all",
  categoryId: "all",
  tag: "all",
  dueScope: "all",
  sortBy: "position",
  sortDir: "asc",
};

function SortableTaskRow({
  task,
  categoryName,
  categoryColor,
  onEdit,
  onToggle,
  onArchive,
  onTrash,
  onToggleSubtask,
  onAiBreakdown,
}: {
  task: Task;
  categoryName?: string;
  categoryColor?: string;
  onEdit: () => void;
  onToggle: () => void;
  onArchive: () => void;
  onTrash: () => void;
  onToggleSubtask: (subtaskId: string) => void;
  onAiBreakdown: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const overdue = isTaskOverdue(task);
  const completedSubs = task.subtasks.filter((s) => s.is_completed).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-2xl border border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-[2px] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)]/40 hover:shadow-md hover:shadow-black/5 dark:hover:shadow-black/30",
        isDragging && "z-20 shadow-xl ring-2 ring-[var(--accent)]"
      )}
    >
      <div className="flex items-start gap-2.5 p-3.5 sm:items-center sm:gap-3 sm:p-4">
        {/* Drag handle */}
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="mt-1 cursor-grab touch-none rounded p-0.5 text-[var(--text-subtle)] hover:text-[var(--text)] active:cursor-grabbing sm:mt-0"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        {/* Checkbox */}
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition sm:mt-0",
            task.status === "done"
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
              : "border-[var(--border-strong)] hover:border-[var(--accent)]"
          )}
          aria-label={task.status === "done" ? "Mark incomplete" : "Mark complete"}
        >
          {task.status === "done" && <Check className="h-3 w-3 stroke-[3]" />}
        </button>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              className={cn(
                "truncate text-left text-sm font-semibold hover:text-[var(--accent)]",
                task.status === "done"
                  ? "text-[var(--text-subtle)] line-through"
                  : "text-[var(--text)]"
              )}
            >
              {task.title}
            </button>
            <PriorityBadge priority={task.priority} compact />
            <StatusPill status={task.status} />
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
            {categoryName && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: categoryColor || "#0F766E" }}
                />
                {categoryName}
              </span>
            )}
            <span className={overdue ? "font-semibold text-[var(--danger)]" : ""}>
              {overdue ? "Overdue · " : ""}
              {formatDueDate(task.due_date)}
            </span>
            {task.recurrence !== "none" && (
              <span className="inline-flex items-center gap-1 capitalize">
                <Repeat className="h-3 w-3" />
                {task.recurrence}
              </span>
            )}
            {task.subtasks.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
              >
                {completedSubs}/{task.subtasks.length} steps
                {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            )}
            {task.tags.map((tag) => (
              <span
                key={tag}
                className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onAiBreakdown}
            className="rounded-lg p-1.5 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            title="AI Break into Subtasks"
            aria-label="AI Breakdown"
          >
            <Sparkles className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
            title="Edit"
            aria-label="Edit task"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onArchive}
            className="hidden rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] sm:inline-flex"
            title="Archive"
            aria-label="Archive task"
          >
            <Archive className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTrash}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
            title="Move to Trash"
            aria-label="Trash task"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Expanded subtasks / description */}
      {expanded && (
        <div className="border-t border-[var(--border)] px-4 py-3">
          {task.description && (
            <p className="mb-2.5 text-xs text-[var(--text-muted)]">{task.description}</p>
          )}
          <div className="space-y-1.5">
            {task.subtasks.map((st) => (
              <label key={st.id} className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={st.is_completed}
                  onChange={() => onToggleSubtask(st.id)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span className={st.is_completed ? "text-[var(--text-subtle)] line-through" : "text-[var(--text)]"}>
                  {st.title}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function TasksView({ onNewTask, onEditTask, searchInputRef }: TasksViewProps) {
  const {
    tasks,
    categories,
    profile,
    toggleTaskComplete,
    archiveTask,
    trashTask,
    toggleSubtask,
    reorderTasks,
    addMultipleSubtasks,
    updateTask,
    notify,
  } = useTaskFlow();

  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.is_archived && !t.is_trashed),
    [tasks]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    activeTasks.forEach((t) => t.tags.forEach((tag) => set.add(tag)));
    return Array.from(set).sort();
  }, [activeTasks]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredTasks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = activeTasks.filter((t) => {
      if (q) {
        const hay = `${t.title} ${t.description} ${t.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.priority !== "all" && t.priority !== filters.priority) return false;
      if (filters.status !== "all" && t.status !== filters.status) return false;
      if (filters.categoryId !== "all" && t.category_id !== filters.categoryId) return false;
      if (filters.tag !== "all" && !t.tags.includes(filters.tag)) return false;
      if (filters.dueScope === "today" && !isTaskDueToday(t)) return false;
      if (filters.dueScope === "overdue" && !isTaskOverdue(t)) return false;
      if (filters.dueScope === "upcoming" && (!t.due_date || isTaskOverdue(t))) return false;
      if (filters.dueScope === "no_date" && t.due_date) return false;
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      let diff = 0;
      switch (filters.sortBy) {
        case "priority":
          diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
          break;
        case "due_date":
          diff =
            (a.due_date ? new Date(a.due_date).getTime() : Infinity) -
            (b.due_date ? new Date(b.due_date).getTime() : Infinity);
          break;
        case "title":
          diff = a.title.localeCompare(b.title);
          break;
        case "created":
          diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          break;
        default:
          diff = a.position - b.position;
      }
      return filters.sortDir === "desc" ? -diff : diff;
    });

    return sorted;
  }, [activeTasks, filters]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = filteredTasks.findIndex((t) => t.id === active.id);
    const newIndex = filteredTasks.findIndex((t) => t.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(filteredTasks, oldIndex, newIndex);
    reorderTasks(reordered.map((t) => t.id));
  };

  const handleQuickBreakdown = async (task: Task) => {
    notify("Generating subtasks...", "info");
    try {
      const res = await fetch("/api/ai/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: task.title,
          description: task.description,
          language: profile.ai_language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Breakdown failed");
      if (Array.isArray(data.subtasks)) {
        await addMultipleSubtasks(task.id, data.subtasks);
      }
      if (data.suggested_priority && data.suggested_priority !== task.priority) {
        await updateTask(task.id, { priority: data.suggested_priority });
      }
    } catch {
      const fallback = localBreakdownTask(task.title, task.description, profile.ai_language);
      await addMultipleSubtasks(task.id, fallback.subtasks);
    }
  };

  const handleExportCSV = () => {
    if (filteredTasks.length === 0) {
      notify("No tasks to export.", "info");
      return;
    }
    exportTasksToCSV(filteredTasks, categories);
    notify("CSV exported!", "success");
  };

  const handleExportPDF = () => {
    if (filteredTasks.length === 0) {
      notify("No tasks to export.", "info");
      return;
    }
    exportTasksToPDF(filteredTasks, categories);
    notify("PDF report exported!", "success");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SplitText
            text="My Tasks"
            as="h1"
            mode="chars"
            className="text-2xl font-bold tracking-tight text-[var(--text)]"
          />
          <p className="text-sm text-[var(--text-muted)]">
            {filteredTasks.length} of {activeTasks.length} active tasks · Drag handle to reorder
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            <FileText className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={onNewTask}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {/* Search & filter bar */}
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search tasks, notes, or #tags... (press /)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 pr-3 pl-9 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filters.sortBy}
              onChange={(e) =>
                setFilters((f) => ({ ...f, sortBy: e.target.value as TaskFilters["sortBy"] }))
              }
              aria-label="Sort tasks"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="position">Custom Order</option>
              <option value="priority">Priority</option>
              <option value="due_date">Due Date</option>
              <option value="created">Newest</option>
              <option value="title">Title (A–Z)</option>
            </select>
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                showFilters
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
              )}
            >
              <Filter className="h-3.5 w-3.5" />
              Filters
            </button>
          </div>
        </div>

        {/* Quick scope chips */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["today", "Today"],
              ["overdue", "Overdue"],
              ["upcoming", "Upcoming"],
              ["no_date", "No Date"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, dueScope: val }))}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition",
                filters.dueScope === val
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--text)]"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3 sm:grid-cols-4">
            <select
              value={filters.priority}
              onChange={(e) =>
                setFilters((f) => ({ ...f, priority: e.target.value as Priority | "all" }))
              }
              aria-label="Filter by priority"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              <option value="all">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) =>
                setFilters((f) => ({ ...f, status: e.target.value as TaskStatus | "all" }))
              }
              aria-label="Filter by status"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              <option value="all">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>

            <select
              value={filters.categoryId}
              onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value }))}
              aria-label="Filter by category"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={filters.tag}
              onChange={(e) => setFilters((f) => ({ ...f, tag: e.target.value }))}
              aria-label="Filter by tag"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              <option value="all">All Tags</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-4 py-12 text-center">
          <p className="text-sm font-medium text-[var(--text)]">No matching tasks found</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Try clearing filters or create a new task.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="rounded-xl border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onNewTask}
              className="rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)]"
            >
              + New Task
            </button>
          </div>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={filteredTasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2.5">
              {filteredTasks.map((task) => {
                const cat = task.category_id ? categoryMap.get(task.category_id) : undefined;
                return (
                  <SortableTaskRow
                    key={task.id}
                    task={task}
                    categoryName={cat?.name}
                    categoryColor={cat?.color}
                    onEdit={() => onEditTask(task)}
                    onToggle={() => toggleTaskComplete(task.id)}
                    onArchive={() => archiveTask(task.id, true)}
                    onTrash={() => trashTask(task.id)}
                    onToggleSubtask={(stId) => toggleSubtask(task.id, stId)}
                    onAiBreakdown={() => handleQuickBreakdown(task)}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
