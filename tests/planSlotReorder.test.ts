import { describe, it, expect } from "vitest";
import { Task } from "../src/types";
import { planSlotReorder, ORDER_GAP, sortTasks, orderChain } from "../src/filterEngine";

function mk(id: string, sortOrder: number | null = null): Task {
  return {
    id, path: "Items/" + id + ".md", title: id, status: "todo", priority: "normal",
    due: null, dueTime: null, scheduled: null, scheduledTime: null, duration: null, start: null,
    sortOrder, project: null, parent: null, labels: [], description: "", recurrence: null,
    recurBasis: "due", reminders: [], created: "2026-07-01", completed: null, cancelled: null,
    externalId: null,
  };
}
const p = (id: string): string => "Items/" + id + ".md";
/** Schreibvorgänge anwenden und die Reihenfolge unter „Manuell" zurückgeben. */
const manualOrder = (all: Task[], writes: { path: string; order: number }[]): string[] => {
  const next = all.map((t) => {
    const w = writes.find((x) => x.path === t.path);
    return w ? { ...t, sortOrder: w.order } : t;
  });
  const byPath = new Map(next.map((t) => [t.path, t]));
  return sortTasks(next, "manual", "asc", (t) => orderChain(t, (q) => byPath.get(q))).map((t) => t.id);
};

describe(`planSlotReorder – Zug in einer Board-Spalte ohne „Manuell"`, () => {
  it(`ergibt unter „Manuell" genau die Reihenfolge, die beim Loslassen zu sehen war`, () => {
    // Angezeigt (z. B. „Smart"): b, a, c – gespeichert ist eine ganz andere Handreihenfolge.
    const a = mk("a", 10), b = mk("b", 30), c = mk("c", 20);
    const shown = [b, a, c];
    const w = planSlotReorder(shown, c, p("b"));   // c ganz nach oben
    expect(manualOrder(shown, w)).toEqual(["c", "b", "a"]);
  });

  it("verteilt nur die vorhandenen Plätze neu – Aufgaben außerhalb der Spalte bleiben dazwischen", () => {
    const a = mk("a", 10), b = mk("b", 30), outside = mk("x", 20);
    const w = planSlotReorder([a, b], b, p("a"));
    expect(w.map((x) => x.order).sort((m, n) => m - n)).toEqual([10, 30]);
    expect(manualOrder([a, b, outside], w)).toEqual(["b", "x", "a"]);
  });

  it("schreibt nur, was sich ändert", () => {
    const a = mk("a", 10), b = mk("b", 20), c = mk("c", 30);
    const w = planSlotReorder([a, b, c], c, p("b"));   // c vor b
    expect(w).toEqual([{ path: p("c"), order: 20 }, { path: p("b"), order: 30 }]);
  });

  it("an dieselbe Stelle zurückgelegt -> nichts zu schreiben", () => {
    const a = mk("a", 10), b = mk("b", 20);
    expect(planSlotReorder([a, b], a, p("b"))).toEqual([]);
    expect(planSlotReorder([a, b], b, null)).toEqual([]);
  });

  it("ohne saubere Plätze (fehlende Werte) wird frisch durchnummeriert", () => {
    const a = mk("a"), b = mk("b", 10), c = mk("c");
    const w = planSlotReorder([a, b, c], c, p("a"));
    expect(w.map((x) => x.order)).toEqual([ORDER_GAP, 2 * ORDER_GAP, 3 * ORDER_GAP]);
    expect(manualOrder([a, b, c], w)).toEqual(["c", "a", "b"]);
  });

  it("doppelte Werte zählen nicht als saubere Plätze", () => {
    const a = mk("a", 10), b = mk("b", 10);
    const w = planSlotReorder([a, b], b, p("a"));
    expect(manualOrder([a, b], w)).toEqual(["b", "a"]);
  });

  it("unbekannter Vorgänger -> ans Ende", () => {
    const a = mk("a", 10), b = mk("b", 20), c = mk("c", 30);
    const w = planSlotReorder([a, b, c], a, p("zzz"));
    expect(manualOrder([a, b, c], w)).toEqual(["b", "c", "a"]);
  });
});
