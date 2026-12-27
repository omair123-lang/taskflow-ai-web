import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Category, Task } from "@/types/task";
import { formatDueDate, getCsvSafeValue } from "./utils";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportTasksToCSV(tasks: Task[], categories: Category[]) {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = [
    "Title",
    "Status",
    "Priority",
    "Category",
    "Tags",
    "Due Date",
    "Recurrence",
    "Subtasks Completed",
    "Description",
  ];

  const rows = tasks.map((task) => {
    const completedSubs = task.subtasks.filter((s) => s.is_completed).length;
    return [
      getCsvSafeValue(task.title),
      getCsvSafeValue(task.status),
      getCsvSafeValue(task.priority),
      getCsvSafeValue(task.category_id ? categoryMap.get(task.category_id) ?? "General" : "General"),
      getCsvSafeValue(task.tags.join(", ")),
      getCsvSafeValue(task.due_date ? formatDueDate(task.due_date) : "None"),
      getCsvSafeValue(task.recurrence),
      getCsvSafeValue(`${completedSubs}/${task.subtasks.length}`),
      getCsvSafeValue(task.description.replaceAll("\n", " ")),
    ].join(",");
  });

  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `taskflow-ai-tasks-${stamp}.csv`);
}

export function exportTasksToPDF(tasks: Task[], categories: Category[]) {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.setFontSize(18);
  doc.setTextColor(15, 118, 110);
  doc.text("TaskFlow AI — Task Report", 40, 42);

  doc.setFontSize(10);
  doc.setTextColor(92, 98, 104);
  const completedCount = tasks.filter((t) => t.status === "done").length;
  doc.text(
    `Generated: ${new Date().toLocaleString()}   |   Total Tasks: ${tasks.length}   |   Completed: ${completedCount}`,
    40,
    60
  );

  autoTable(doc, {
    startY: 76,
    head: [["Title", "Status", "Priority", "Category", "Tags", "Due Date", "Subtasks"]],
    body: tasks.map((task) => {
      const doneSubs = task.subtasks.filter((s) => s.is_completed).length;
      return [
        task.title,
        task.status.replace("_", " "),
        task.priority,
        task.category_id ? categoryMap.get(task.category_id) ?? "General" : "General",
        task.tags.join(", ") || "—",
        formatDueDate(task.due_date),
        `${doneSubs}/${task.subtasks.length}`,
      ];
    }),
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    alternateRowStyles: { fillColor: [247, 247, 245] },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`taskflow-ai-report-${stamp}.pdf`);
}
