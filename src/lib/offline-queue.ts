import type { Subtask, Task, UserProfile } from "@/types/task";

export type SyncOperation =
  | {
      id: string;
      kind: "upsert_task";
      taskId: string;
      payload: Omit<Task, "subtasks">;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "update_task";
      taskId: string;
      patch: Partial<Omit<Task, "subtasks">>;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "delete_task";
      taskId: string;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "upsert_subtask";
      subtaskId: string;
      taskId: string;
      payload: Subtask;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "update_subtask";
      subtaskId: string;
      taskId: string;
      patch: Partial<Pick<Subtask, "title" | "is_completed" | "position">>;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "delete_subtask";
      subtaskId: string;
      taskId: string;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "upsert_category";
      categoryId: string;
      payload: { id: string; user_id: string; name: string; color: string };
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "delete_category";
      categoryId: string;
      attempts: number;
      createdAt: number;
    }
  | {
      id: string;
      kind: "update_profile";
      userId: string;
      patch: Partial<
        Pick<UserProfile, "full_name" | "daily_goal" | "notifications_enabled" | "ai_language" | "theme">
      >;
      attempts: number;
      createdAt: number;
    };

export type NewSyncOp =
  | Omit<Extract<SyncOperation, { kind: "upsert_task" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "update_task" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "delete_task" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "upsert_subtask" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "update_subtask" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "delete_subtask" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "upsert_category" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "delete_category" }>, "id" | "attempts" | "createdAt">
  | Omit<Extract<SyncOperation, { kind: "update_profile" }>, "id" | "attempts" | "createdAt">;

const QUEUE_PREFIX = "taskflow_ai_sync_queue_v1:";

export function getSyncQueueKey(userId: string): string {
  return `${QUEUE_PREFIX}${userId}`;
}

export function loadSyncQueue(userId: string): SyncOperation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getSyncQueueKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncOperation[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(userId: string, queue: SyncOperation[]): void {
  if (typeof window === "undefined") return;
  try {
    if (queue.length === 0) {
      window.localStorage.removeItem(getSyncQueueKey(userId));
    } else {
      window.localStorage.setItem(getSyncQueueKey(userId), JSON.stringify(queue));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function makeOpId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Pure coalescing queue insertion to prevent duplicate rows and ghost records
 * across offline create -> edit -> delete sequences.
 */
export function enqueueSyncOp(queue: SyncOperation[], incoming: NewSyncOp): SyncOperation[] {
  const next = queue.map((op) => ({ ...op }));
  const now = Date.now();

  if (incoming.kind === "upsert_task") {
    const existingIdx = next.findIndex(
      (o) => o.kind === "upsert_task" && o.taskId === incoming.taskId
    );
    if (existingIdx !== -1) {
      next[existingIdx] = {
        ...(next[existingIdx] as Extract<SyncOperation, { kind: "upsert_task" }>),
        payload: incoming.payload,
        createdAt: now,
      };
      return next;
    }
    return [
      ...next.filter(
        (o) => !((o.kind === "update_task" || o.kind === "delete_task") && o.taskId === incoming.taskId)
      ),
      { ...incoming, id: makeOpId(), attempts: 0, createdAt: now },
    ];
  }

  if (incoming.kind === "update_task") {
    const upsertIdx = next.findIndex(
      (o) => o.kind === "upsert_task" && o.taskId === incoming.taskId
    );
    if (upsertIdx !== -1) {
      const target = next[upsertIdx] as Extract<SyncOperation, { kind: "upsert_task" }>;
      next[upsertIdx] = {
        ...target,
        payload: { ...target.payload, ...incoming.patch },
        createdAt: now,
      };
      return next;
    }
    const updateIdx = next.findIndex(
      (o) => o.kind === "update_task" && o.taskId === incoming.taskId
    );
    if (updateIdx !== -1) {
      const target = next[updateIdx] as Extract<SyncOperation, { kind: "update_task" }>;
      next[updateIdx] = {
        ...target,
        patch: { ...target.patch, ...incoming.patch },
        createdAt: now,
      };
      return next;
    }
    return [...next, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
  }

  if (incoming.kind === "delete_task") {
    const hadUnsyncedCreate = next.some(
      (o) => o.kind === "upsert_task" && o.taskId === incoming.taskId
    );
    const cleaned = next.filter((o) => {
      if (
        (o.kind === "upsert_task" || o.kind === "update_task" || o.kind === "delete_task") &&
        o.taskId === incoming.taskId
      ) {
        return false;
      }
      if (
        (o.kind === "upsert_subtask" || o.kind === "update_subtask" || o.kind === "delete_subtask") &&
        o.taskId === incoming.taskId
      ) {
        return false;
      }
      return true;
    });
    // If the task was never synced to the server yet, removing it cancels the create cleanly.
    if (hadUnsyncedCreate) return cleaned;
    return [...cleaned, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
  }

  if (incoming.kind === "upsert_subtask") {
    const existingIdx = next.findIndex(
      (o) => o.kind === "upsert_subtask" && o.subtaskId === incoming.subtaskId
    );
    if (existingIdx !== -1) {
      next[existingIdx] = {
        ...(next[existingIdx] as Extract<SyncOperation, { kind: "upsert_subtask" }>),
        payload: incoming.payload,
        createdAt: now,
      };
      return next;
    }
    return [
      ...next.filter(
        (o) =>
          !((o.kind === "update_subtask" || o.kind === "delete_subtask") &&
            o.subtaskId === incoming.subtaskId)
      ),
      { ...incoming, id: makeOpId(), attempts: 0, createdAt: now },
    ];
  }

  if (incoming.kind === "update_subtask") {
    const upsertIdx = next.findIndex(
      (o) => o.kind === "upsert_subtask" && o.subtaskId === incoming.subtaskId
    );
    if (upsertIdx !== -1) {
      const target = next[upsertIdx] as Extract<SyncOperation, { kind: "upsert_subtask" }>;
      next[upsertIdx] = {
        ...target,
        payload: { ...target.payload, ...incoming.patch },
        createdAt: now,
      };
      return next;
    }
    const updateIdx = next.findIndex(
      (o) => o.kind === "update_subtask" && o.subtaskId === incoming.subtaskId
    );
    if (updateIdx !== -1) {
      const target = next[updateIdx] as Extract<SyncOperation, { kind: "update_subtask" }>;
      next[updateIdx] = {
        ...target,
        patch: { ...target.patch, ...incoming.patch },
        createdAt: now,
      };
      return next;
    }
    return [...next, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
  }

  if (incoming.kind === "delete_subtask") {
    const hadUnsyncedCreate = next.some(
      (o) => o.kind === "upsert_subtask" && o.subtaskId === incoming.subtaskId
    );
    const cleaned = next.filter(
      (o) =>
        !((o.kind === "upsert_subtask" || o.kind === "update_subtask" || o.kind === "delete_subtask") &&
          o.subtaskId === incoming.subtaskId)
    );
    if (hadUnsyncedCreate) return cleaned;
    return [...cleaned, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
  }

  if (incoming.kind === "upsert_category") {
    const cleaned = next.filter(
      (o) =>
        !((o.kind === "upsert_category" || o.kind === "delete_category") &&
          o.categoryId === incoming.categoryId)
    );
    return [...cleaned, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
  }

  if (incoming.kind === "delete_category") {
    const hadUnsyncedCreate = next.some(
      (o) => o.kind === "upsert_category" && o.categoryId === incoming.categoryId
    );
    const cleaned = next.filter(
      (o) =>
        !((o.kind === "upsert_category" || o.kind === "delete_category") &&
          o.categoryId === incoming.categoryId)
    );
    if (hadUnsyncedCreate) return cleaned;
    return [...cleaned, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
  }

  // update_profile coalesces into one entry
  const profileIdx = next.findIndex(
    (o) => o.kind === "update_profile" && o.userId === incoming.userId
  );
  if (profileIdx !== -1) {
    const target = next[profileIdx] as Extract<SyncOperation, { kind: "update_profile" }>;
    next[profileIdx] = {
      ...target,
      patch: { ...target.patch, ...incoming.patch },
      createdAt: now,
    };
    return next;
  }
  return [...next, { ...incoming, id: makeOpId(), attempts: 0, createdAt: now }];
}

/**
 * Re-applies pending offline operations on top of freshly fetched cloud tasks
 * so reconnect fetches never wipe unsynced local edits or subtasks.
 */
export function applyPendingOpsToTasks(serverTasks: Task[], queue: SyncOperation[]): Task[] {
  const map = new Map<string, Task>(
    serverTasks.map((t) => [t.id, { ...t, subtasks: t.subtasks.map((s) => ({ ...s })) }])
  );

  for (const op of queue) {
    if (op.kind === "upsert_task") {
      const existing = map.get(op.taskId);
      map.set(op.taskId, {
        ...op.payload,
        subtasks: existing?.subtasks ?? [],
      });
    } else if (op.kind === "update_task") {
      const existing = map.get(op.taskId);
      if (existing) map.set(op.taskId, { ...existing, ...op.patch });
    } else if (op.kind === "delete_task") {
      map.delete(op.taskId);
    } else if (op.kind === "upsert_subtask") {
      const task = map.get(op.taskId);
      if (task) {
        const subs = task.subtasks.filter((s) => s.id !== op.subtaskId);
        subs.push(op.payload);
        subs.sort((a, b) => a.position - b.position);
        map.set(op.taskId, { ...task, subtasks: subs });
      }
    } else if (op.kind === "update_subtask") {
      const task = map.get(op.taskId);
      if (task) {
        map.set(op.taskId, {
          ...task,
          subtasks: task.subtasks.map((s) =>
            s.id === op.subtaskId ? { ...s, ...op.patch } : s
          ),
        });
      }
    } else if (op.kind === "delete_subtask") {
      const task = map.get(op.taskId);
      if (task) {
        map.set(op.taskId, {
          ...task,
          subtasks: task.subtasks.filter((s) => s.id !== op.subtaskId),
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.position - b.position);
}

/**
 * Exponential backoff delay for retrying failed sync operations (capped at 30s).
 */
export function getRetryDelayMs(attempts: number): number {
  const schedule = [2000, 5000, 12000, 20000, 30000];
  return schedule[Math.min(Math.max(0, attempts), schedule.length - 1)];
}
