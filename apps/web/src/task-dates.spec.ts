import { afterEach, describe, expect, it, vi } from "vitest";
import { dueDateInputToIso, dueState, dueStateLabel, formatDueDate, utcDateKey } from "./task-dates";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("task due date helpers", () => {
  it("formats a stored due date as the same calendar day in UTC+14", () => {
    vi.stubEnv("TZ", "Pacific/Kiritimati");
    const stored = "2026-12-20T12:00:00.000Z";
    expect(new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(stored))).toContain("21");
    expect(formatDueDate(stored)).toBe("20 de dez. de 2026");
    expect(formatDueDate(null)).toBe("Sem prazo");
    expect(formatDueDate("not-a-date")).toBe("Sem prazo");
  });

  it("classifies overdue and upcoming tasks by UTC calendar day", () => {
    const now = new Date("2026-12-27T23:30:00.000Z");
    expect(dueState({ dueAt: "2026-12-26T12:00:00.000Z", status: "NEW" }, now)).toBe("overdue");
    expect(dueState({ dueAt: "2026-12-27T12:00:00.000Z", status: "WAITING" }, now)).toBe("soon");
    expect(dueState({ dueAt: "2027-01-03T12:00:00.000Z", status: "NEW" }, now)).toBe("soon");
    expect(dueState({ dueAt: "2027-01-04T12:00:00.000Z", status: "NEW" }, now)).toBeNull();
    expect(dueState({ dueAt: "2026-12-20T12:00:00.000Z", status: "COMPLETED" }, now)).toBeNull();
    expect(dueState({ dueAt: null, status: "NEW" }, now)).toBeNull();
  });

  it("labels each due state", () => {
    expect(dueStateLabel("overdue")).toBe("Atrasada");
    expect(dueStateLabel("soon")).toBe("Prazo próximo");
    expect(dueStateLabel(null)).toBe("");
  });

  it("serializes calendar inputs as unstable-zone-safe UTC noon", () => {
    expect(dueDateInputToIso("2026-12-20")).toBe("2026-12-20T12:00:00.000Z");
    expect(dueDateInputToIso("")).toBeNull();
    expect(dueDateInputToIso("invalid")).toBeNull();
  });

  it("builds sortable UTC date keys", () => {
    expect(utcDateKey(new Date("2026-01-05T23:59:59.000Z"))).toBe("2026-01-05");
  });
});
