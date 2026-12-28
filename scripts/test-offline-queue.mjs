import assert from "node:assert/strict";
import {
  applyPendingOpsToTasks,
  enqueueSyncOp,
  getRetryDelayMs,
} from "../src/lib/offline-queue.ts";

const makeTask = (id, title, overrides = {}) => ({
  id,
  user_id: "user-1",
  category_id: null,
  title,
  description: "",
  status: "todo",
  priority: "medium",
  tags: [],
  due_date: null,
  reminder_at: null,
  recurrence: "none",
  position: 0,
  is_archived: false,
  is_trashed: false,
  trashed_at: null,
  completed_at: null,
  created_at: "2026-12-28T00:00:00.000Z",
  updated_at: "2026-12-28T00:00:00.000Z",
  ...overrides,
});

const makeSubtask = (id, task_id, title, position = 0, is_completed = false) => ({
  id,
  task_id,
  user_id: "user-1",
  title,
  is_completed,
  position,
  created_at: "2026-12-28T00:00:00.000Z",
});

// Test 1: Offline create + edit coalesces into ONE idempotent upsert (no duplicates)
let q = [];
q = enqueueSyncOp(q, { kind: "upsert_task", taskId: "t1", payload: makeTask("t1", "Draft") });
q = enqueueSyncOp(q, { kind: "update_task", taskId: "t1", patch: { title: "Edited Offline", priority: "high" } });
assert.equal(q.length, 1, "Expected 1 coalesced op after create+edit");
assert.equal(q[0].kind, "upsert_task");
assert.equal(q[0].payload.title, "Edited Offline");
assert.equal(q[0].payload.priority, "high");

// Test 2: Adding, editing, and toggling subtasks offline
q = enqueueSyncOp(q, { kind: "upsert_subtask", subtaskId: "s1", taskId: "t1", payload: makeSubtask("s1", "t1", "Step 1") });
q = enqueueSyncOp(q, { kind: "upsert_subtask", subtaskId: "s2", taskId: "t1", payload: makeSubtask("s2", "t1", "Step 2", 1) });
q = enqueueSyncOp(q, { kind: "update_subtask", subtaskId: "s1", taskId: "t1", patch: { title: "Step 1 Edited", is_completed: true } });
assert.equal(q.length, 3, "Expected task + 2 coalesced subtasks");
assert.equal(q[1].payload.title, "Step 1 Edited");
assert.equal(q[1].payload.is_completed, true);

// Test 3: Merge pending offline ops on top of stale server snapshot
const merged = applyPendingOpsToTasks(
  [{ ...makeTask("t0", "Server Task"), subtasks: [] }],
  q
);
assert.equal(merged.length, 2, "Expected server task + offline created task");
const mergedT1 = merged.find((t) => t.id === "t1");
assert.ok(mergedT1, "Offline task must survive cloud snapshot merge");
assert.equal(mergedT1.title, "Edited Offline");
assert.equal(mergedT1.subtasks.length, 2, "Both offline subtasks must be preserved");
assert.equal(mergedT1.subtasks[0].is_completed, true);

// Test 4: Delete unsynced subtask cancels its upsert cleanly
q = enqueueSyncOp(q, { kind: "delete_subtask", subtaskId: "s2", taskId: "t1" });
assert.equal(q.some((o) => o.kind === "upsert_subtask" && o.subtaskId === "s2"), false);
assert.equal(q.some((o) => o.kind === "delete_subtask" && o.subtaskId === "s2"), false);

// Test 5: Delete unsynced task cancels task + all child subtasks (no ghost rows)
q = enqueueSyncOp(q, { kind: "delete_task", taskId: "t1" });
assert.equal(q.length, 0, "Queue should be completely empty after deleting unsynced task");

// Test 6: Delete existing synced task emits a delete_task op
q = enqueueSyncOp(q, { kind: "update_task", taskId: "t0", patch: { title: "Temp" } });
q = enqueueSyncOp(q, { kind: "delete_task", taskId: "t0" });
assert.equal(q.length, 1);
assert.equal(q[0].kind, "delete_task");
assert.equal(q[0].taskId, "t0");

// Test 7: Duplicate upsert for same task ID never creates duplicate queue entries
q = enqueueSyncOp([], { kind: "upsert_task", taskId: "t9", payload: makeTask("t9", "V1") });
q = enqueueSyncOp(q, { kind: "upsert_task", taskId: "t9", payload: makeTask("t9", "V2") });
assert.equal(q.length, 1);
assert.equal(q[0].payload.title, "V2");

// Test 8: Exponential retry backoff schedule
assert.equal(getRetryDelayMs(0), 2000);
assert.equal(getRetryDelayMs(1), 5000);
assert.equal(getRetryDelayMs(4), 30000);
assert.equal(getRetryDelayMs(99), 30000);

console.log("PASS: All 8 offline sync & subtask queue unit tests passed.");
