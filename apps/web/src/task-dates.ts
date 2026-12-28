export type TaskDueState = "overdue" | "soon" | null;

interface DueTask {
  dueAt: string | null;
  status: string;
}

const dueDateFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" });

export function utcDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dueState(task: DueTask, now: Date = new Date()): TaskDueState {
  if (!task.dueAt || task.status === "COMPLETED") return null;
  const dueDate = task.dueAt.slice(0, 10);
  if (dueDate < utcDateKey(now)) return "overdue";
  const nextWeek = new Date(now);
  nextWeek.setUTCDate(now.getUTCDate() + 7);
  return dueDate <= utcDateKey(nextWeek) ? "soon" : null;
}

export function dueStateLabel(state: TaskDueState): string {
  if (state === "overdue") return "Atrasada";
  if (state === "soon") return "Prazo próximo";
  return "";
}

// Calendar due dates are stored as a UTC date key at noon. Formatting with the
// browser timezone would shift the displayed day in UTC+13/+14, so keep UTC.
export function formatDueDate(value: string | null): string {
  if (!value) return "Sem prazo";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sem prazo" : dueDateFormatter.format(date);
}

export function dueDateInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
