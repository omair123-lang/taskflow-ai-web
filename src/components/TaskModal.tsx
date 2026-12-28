"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Loader2,
  Mic,
  MicOff,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { Priority, Recurrence, Task, TaskStatus } from "@/types/task";
import { useTaskFlow } from "@/contexts/TaskFlowProvider";
import { taskInputSchema } from "@/lib/validators";
import { CATEGORY_COLORS, formatDateTimeLocal, formatTimeInput } from "@/lib/utils";
import { localBreakdownTask } from "@/lib/ai-fallback";
import { useVoiceInput } from "@/hooks/useVoiceInput";

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTask?: Task | null;
  defaultStatus?: TaskStatus;
  defaultDueDate?: string | null;
}

export function TaskModal({
  isOpen,
  onClose,
  editingTask,
  defaultStatus = "todo",
  defaultDueDate = null,
}: TaskModalProps) {
  const {
    categories,
    profile,
    createTask,
    updateTask,
    addMultipleSubtasks,
    addSubtask,
    updateSubtask,
    toggleSubtask,
    deleteSubtask,
    createCategory,
    notify,
  } = useTaskFlow();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<Priority>("medium");
  const [categoryId, setCategoryId] = useState<string>("");
  const [tagsInput, setTagsInput] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [reminderAt, setReminderAt] = useState("");
  const [recurrence, setRecurrence] = useState<Recurrence>("none");
  const [draftSubtasks, setDraftSubtasks] = useState<string[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editingSubtaskTitle, setEditingSubtaskTitle] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [showNewCat, setShowNewCat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editingTaskRef = React.useRef<Task | null | undefined>(editingTask);
  useEffect(() => {
    editingTaskRef.current = editingTask;
  }, [editingTask]);

  const voice = useVoiceInput(
    (transcript) => {
      setTitle((prev) => (prev ? `${prev} ${transcript}` : transcript));
      notify("Voice captured!", "success");
    },
    profile.ai_language === "hindi" ? "hi-IN" : "en-IN"
  );

  const editingId = editingTask?.id ?? null;

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      setError(null);
      setAiNote(null);
      setNewSubtask("");
      setEditingSubtaskId(null);
      setEditingSubtaskTitle("");
      setShowNewCat(false);
      setNewCatName("");

      const current = editingTaskRef.current;
      if (current) {
        setTitle(current.title);
        setDescription(current.description);
        setStatus(current.status);
        setPriority(current.priority);
        setCategoryId(current.category_id ?? "");
        setTagsInput(current.tags.join(", "));
        setDueDate(formatTimeInput(current.due_date));
        setReminderAt(formatDateTimeLocal(current.reminder_at));
        setRecurrence(current.recurrence);
        setDraftSubtasks([]);
      } else {
        setTitle("");
        setDescription("");
        setStatus(defaultStatus);
        setPriority("medium");
        setCategoryId(categories[0]?.id ?? "");
        setTagsInput("");
        setDueDate(defaultDueDate ? formatTimeInput(defaultDueDate) : "");
        setReminderAt("");
        setRecurrence("none");
        setDraftSubtasks([]);
      }
    });
    // Reset only when opening or switching to a different task ID so editing subtasks never wipes form inputs
  }, [isOpen, editingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAddSubtask = async () => {
    const clean = newSubtask.trim();
    if (!clean) return;
    if (editingTask) {
      await addSubtask(editingTask.id, clean);
    } else {
      setDraftSubtasks((prev) => [...prev, clean]);
    }
    setNewSubtask("");
  };

  const handleAiBreakdown = async () => {
    if (title.trim().length < 2) {
      setError("Pehle task ka title likho, phir AI breakdown use karo.");
      return;
    }
    setError(null);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          language: profile.ai_language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI breakdown failed");

      const priorityRank = { low: 1, medium: 2, high: 3 };
      if (
        data.suggested_priority &&
        priorityRank[data.suggested_priority as Priority] > priorityRank[priority]
      ) {
        setPriority(data.suggested_priority);
      }
      if (Array.isArray(data.subtasks) && data.subtasks.length > 0) {
        if (editingTask) {
          await addMultipleSubtasks(editingTask.id, data.subtasks);
        } else {
          setDraftSubtasks((prev) => Array.from(new Set([...prev, ...data.subtasks])));
        }
      }
      setAiNote(
        `${data.provider === "gemini" ? "Gemini AI" : "Smart Local AI"}: ${
          data.reason || "Subtasks generated."
        }`
      );
    } catch {
      const fallback = localBreakdownTask(title.trim(), description.trim(), profile.ai_language);
      if (editingTask) {
        await addMultipleSubtasks(editingTask.id, fallback.subtasks);
      } else {
        setDraftSubtasks((prev) => Array.from(new Set([...prev, ...fallback.subtasks])));
      }
      setAiNote(`Offline Smart AI: ${fallback.reason}`);
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateCategory = async () => {
    const clean = newCatName.trim();
    if (!clean) return;
    const color = CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length];
    const created = await createCategory(clean, color);
    if (created) {
      setCategoryId(created.id);
      setNewCatName("");
      setShowNewCat(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim().replace(/^#/, "").toLowerCase())
      .filter(Boolean)
      .slice(0, 10);

    const dueIso = dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null;
    const reminderIso = reminderAt ? new Date(reminderAt).toISOString() : null;

    const validation = taskInputSchema.safeParse({
      title,
      description,
      status,
      priority,
      category_id: categoryId || null,
      tags,
      due_date: dueIso,
      reminder_at: reminderIso,
      recurrence,
      subtasks: draftSubtasks,
    });

    if (!validation.success) {
      setError(validation.error.issues[0]?.message || "Please check the form fields.");
      return;
    }

    setSaving(true);
    try {
      if (editingTask) {
        await updateTask(editingTask.id, {
          title: validation.data.title,
          description: validation.data.description,
          status: validation.data.status,
          priority: validation.data.priority,
          category_id: validation.data.category_id,
          tags: validation.data.tags,
          due_date: validation.data.due_date,
          reminder_at: validation.data.reminder_at,
          recurrence: validation.data.recurrence,
          completed_at:
            validation.data.status === "done"
              ? editingTask.completed_at || new Date().toISOString()
              : null,
        });
        notify("Task updated!", "success");
      } else {
        await createTask(validation.data);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const existingSubtasks = editingTask?.subtasks ?? [];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:rounded-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
              <h2 id="task-modal-title" className="text-base font-semibold text-[var(--text)]">
                {editingTask ? "Edit Task" : "New Task"}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {error && (
                <div className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
                  {error}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="task-title-input" className="text-xs font-semibold text-[var(--text-muted)]">
                    Task Title *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={voice.isListening ? voice.stopListening : voice.startListening}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        voice.isListening
                          ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                          : "bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {voice.isListening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                      {voice.isListening ? "Stop" : "Voice"}
                    </button>
                    <button
                      type="button"
                      onClick={handleAiBreakdown}
                      disabled={aiLoading}
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--accent)] transition hover:opacity-90 disabled:opacity-60"
                    >
                      {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      AI Breakdown
                    </button>
                  </div>
                </div>
                <input
                  id="task-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Finish DSA revision before Friday"
                  autoFocus
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
                {voice.error && (
                  <p className="mt-1 text-[11px] text-[var(--danger)]">{voice.error}</p>
                )}
              </div>

              {aiNote && (
                <div className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]">
                  {aiNote}
                </div>
              )}

              <div>
                <label htmlFor="task-desc-input" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                  Description / Notes
                </label>
                <textarea
                  id="task-desc-input"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add helpful context, links, or checklist details..."
                  className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">Priority</span>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-muted)] p-1">
                    {(["high", "medium", "low"] as Priority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition ${
                          priority === p
                            ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                            : "text-[var(--text-muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="task-status-select" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                    Status
                  </label>
                  <select
                    id="task-status-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="task-due-input" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                    Due Date
                  </label>
                  <input
                    id="task-due-input"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="task-recurrence-select" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                    Repeat
                  </label>
                  <select
                    id="task-recurrence-select"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="task-category-select" className="text-xs font-semibold text-[var(--text-muted)]">
                      Category
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewCat((s) => !s)}
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                    >
                      {showNewCat ? "Cancel" : "+ New"}
                    </button>
                  </div>
                  {showNewCat ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="Category name"
                        className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCreateCategory}
                        className="rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      id="task-category-select"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      <option value="">No category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label htmlFor="task-reminder-input" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                    Reminder (Browser Alert)
                  </label>
                  <input
                    id="task-reminder-input"
                    type="datetime-local"
                    value={reminderAt}
                    onChange={(e) => setReminderAt(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="task-tags-input" className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                  Tags (comma separated)
                </label>
                <input
                  id="task-tags-input"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="exam, urgent, frontend"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              {/* Subtasks */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                  Subtasks ({editingTask ? existingSubtasks.length : draftSubtasks.length})
                </span>
                <div className="space-y-1.5">
                  {editingTask
                    ? existingSubtasks.map((st) => {
                        const isEditingSub = editingSubtaskId === st.id;
                        return (
                          <div
                            key={st.id}
                            className="flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5"
                          >
                            <input
                              type="checkbox"
                              checked={st.is_completed}
                              onChange={() => toggleSubtask(editingTask.id, st.id)}
                              className="h-4 w-4 accent-[var(--accent)]"
                            />
                            {isEditingSub ? (
                              <input
                                type="text"
                                value={editingSubtaskTitle}
                                onChange={(e) => setEditingSubtaskTitle(e.target.value)}
                                onKeyDown={async (e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    if (editingSubtaskTitle.trim()) {
                                      await updateSubtask(editingTask.id, st.id, editingSubtaskTitle);
                                    }
                                    setEditingSubtaskId(null);
                                  } else if (e.key === "Escape") {
                                    setEditingSubtaskId(null);
                                  }
                                }}
                                autoFocus
                                className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                              />
                            ) : (
                              <span
                                className={`flex-1 text-xs ${
                                  st.is_completed
                                    ? "text-[var(--text-subtle)] line-through"
                                    : "text-[var(--text)]"
                                }`}
                              >
                                {st.title}
                              </span>
                            )}
                            {isEditingSub ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (editingSubtaskTitle.trim()) {
                                    await updateSubtask(editingTask.id, st.id, editingSubtaskTitle);
                                  }
                                  setEditingSubtaskId(null);
                                }}
                                className="text-[var(--ok)] hover:opacity-80"
                                aria-label="Save subtask"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSubtaskId(st.id);
                                  setEditingSubtaskTitle(st.title);
                                }}
                                className="text-[var(--text-subtle)] hover:text-[var(--accent)]"
                                aria-label="Edit subtask"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteSubtask(editingTask.id, st.id)}
                              className="text-[var(--text-subtle)] hover:text-[var(--danger)]"
                              aria-label="Delete subtask"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })
                    : draftSubtasks.map((st, idx) => (
                        <div
                          key={`${st}-${idx}`}
                          className="flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5"
                        >
                          <span className="flex-1 text-xs text-[var(--text)]">{st}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftSubtasks((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[var(--text-subtle)] hover:text-[var(--danger)]"
                            aria-label="Remove subtask"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newSubtask}
                      onChange={(e) => setNewSubtask(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSubtask();
                        }
                      }}
                      placeholder="Add a step..."
                      className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubtask}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingTask ? "Save Changes" : "Create Task"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
