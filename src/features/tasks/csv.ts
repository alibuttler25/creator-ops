import type { TaskWithAssignee } from "@/services/taskService";

import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_WORKFLOW_STAGE_LABELS } from "./constants";

const HEADERS = [
  "ID",
  "Title",
  "Status",
  "Priority",
  "Workflow stage",
  "Assignee",
  "Due date",
  "Created at",
  "Updated at",
];

function escape(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function tasksToCsv(tasks: TaskWithAssignee[]): string {
  const rows = tasks.map((t) =>
    [
      t.id,
      t.title,
      t.status ? (TASK_STATUS_LABELS[t.status] ?? t.status) : "",
      t.priority ? (TASK_PRIORITY_LABELS[t.priority] ?? t.priority) : "",
      t.workflow_stage ? (TASK_WORKFLOW_STAGE_LABELS[t.workflow_stage] ?? t.workflow_stage) : "",
      t.assignee?.full_name ?? "",
      t.due_date ?? "",
      t.created_at ?? "",
      t.updated_at ?? "",
    ]
      .map(escape)
      .join(","),
  );
  return [HEADERS.map(escape).join(","), ...rows].join("\n");
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
