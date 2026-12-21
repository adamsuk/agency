import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadClient } from "../helpers/client";

let store: Awaited<ReturnType<typeof loadClient>>["store"];
let index: Awaited<ReturnType<typeof loadClient>>["index"];
const today = new Date(2026, 11, 21, 12);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(today);
  ({ store, index } = await loadClient());
});
afterEach(() => { vi.useRealTimers(); });

const chunk = (id: string) => index.chunks.find((c) => c.id === id)!;

describe("normalise", () => {
  it("turns anything that is not an object into blank progress", () => {
    for (const bad of [null, undefined, 3, "x", true]) expect(store.normalise(bad)).toEqual(store.blank());
  });
  it("replaces wrong types with empty values", () => {
    const s = store.normalise({ chunks: [], cards: "x", activity: null, milestones: 4, prefs: [] });
    expect(s).toMatchObject({ chunks: {}, cards: {}, activity: {}, milestones: {}, v: 2 });
    expect(s.prefs).toEqual({ focus: false });
  });
  it("keeps valid activity and drops the rest", () => {
    const s = store.normalise({ activity: { "2026-12-01": 2.7, "2026-12-02": 0, "bad": 3, "2026-12-03": "x" } });
    expect(s.activity).toEqual({ "2026-12-01": 2 });
  });
  it("keeps milestone ids it knows, with a valid day", () => {
    const s = store.normalise({ milestones: { "milestone-1": "2026-11-01", "milestone-2": "soon", "other": "2026-11-01" } });
    expect(s.milestones).toEqual({ "milestone-1": "2026-11-01", "milestone-2": "2026-01-01" });
  });
  it("repairs review cards and drops ones with no due day", () => {
    const s = store.normalise({ cards: { "1.1:0": { box: 99, due: "2026-12-01", reps: "3" }, "1.1:1": { box: -4, due: "2026-12-01", last: "x" }, "1.1:2": { box: 1 }, "1.1:3": null } });
    expect(s.cards["1.1:0"]).toMatchObject({ box: 4, reps: 3 });
    expect(s.cards["1.1:1"]).toMatchObject({ box: 0, reps: 0, last: undefined });
    expect(s.cards).not.toHaveProperty("1.1:2");
    expect(s.cards).not.toHaveProperty("1.1:3");
  });
  it("repairs chunk progress", () => {
    const s = store.normalise({ chunks: {
      "1.1": { s: "weird", done: "nope", grade: { 0: "got", 1: "great" }, ans: { 0: 5 }, reviewed: 1, committed: true,
        found: { "notes/1.1.md": "2026-12-01", "x": "bad" }, opened: ["x"] },
      "1.2": "x"
    } });
    expect(s.chunks["1.1"]).toEqual({ done: undefined, started: undefined, grade: { 0: "got" }, ans: { 0: "5" }, reviewed: true, found: { "notes/1.1.md": "2026-12-01" } });
    expect(s.chunks).not.toHaveProperty("1.2");
  });
  it("only keeps known preferences", () => {
    expect(store.normalise({ prefs: { theme: "dark", focus: 1, repo: "scott/agents-learning" } }).prefs).toEqual({ theme: "dark", focus: true, repo: "scott/agents-learning" });
    expect(store.normalise({ prefs: { theme: "pink", repo: "not a repo" } }).prefs).toEqual({ focus: false });
  });
  it("is stable: normalising twice changes nothing", () => {
    const once = store.normalise({ chunks: { "1.1": { s: "done", done: "2026-12-01", grade: { 0: "got" } } }, activity: { "2026-12-01": 1 }, last: 5 });
    expect(store.normalise(structuredClone(once))).toEqual(once);
    expect(once.last).toBeNull();
  });
});

describe("REPO_RE", () => {
  it.each(["scott/agents-learning", "a/b", "Scott-1/my.repo_2", "a".repeat(39) + "/x"])("accepts %s", (r) => expect(store.REPO_RE.test(r)).toBe(true));
  it.each(["", "scott", "/repo", "scott/", "-scott/repo", "scott/repo/extra", "scott/..", "scott/.", "sc ott/repo", "a".repeat(40) + "/x", "https://github.com/a/b"])("rejects %s", (r) => expect(store.REPO_RE.test(r)).toBe(false));
});

describe("loading saved progress", () => {
  it("migrates the first version's progress", async () => {
    ({ store } = await loadClient({ storage: { "agency-learning-progress-v1": JSON.stringify({ "chunk-1.1": true, "chunk-1.2": false, "milestone-1": true }) } }));
    expect(Object.keys(store.state.chunks)).toEqual(["1.1"]);
    expect(store.state.chunks["1.1"]).toEqual({ s: "done", done: "2026-12-21" });
    expect(store.state.milestones).toEqual({ "milestone-1": "2026-12-21" });
  });
  it("prefers current progress over the old format", async () => {
    ({ store } = await loadClient({ storage: { "agency-learning-v2": JSON.stringify({ chunks: { "2.1": { s: "done" } } }), "agency-learning-progress-v1": JSON.stringify({ "chunk-1.1": true }) } }));
    expect(Object.keys(store.state.chunks)).toEqual(["2.1"]);
  });
  it("starts blank when storage is corrupt", async () => {
    ({ store } = await loadClient({ storage: { "agency-learning-v2": "{not json" } }));
    expect(store.state).toEqual(store.blank());
  });
  it("saves what it loads, so a reload gives the same state", async () => {
    store.cw("1.1").s = "active";
    store.persist();
    expect(JSON.parse(localStorage.getItem(store.STORE_KEY)!)).toEqual(store.state);
  });
});

describe("steps and status", () => {
  it("a chunk starts new, with learn as the first open step", () => {
    const c = chunk("2.2");
    expect(store.status(c)).toBe("new");
    expect(store.firstOpenStep(c)).toBe("learn");
    expect(store.stepsDone(c)).toBe(0);
  });
  it("each step is done only when all of it is done", () => {
    const c = chunk("2.2"), s = store.cw(c.id);
    s.seen = { learn: true };
    expect(store.stepDone(c, "learn")).toBe(true);
    s.grade = { 0: "got" };
    expect(store.stepDone(c, "recall")).toBe(c.quiz.length === 1);
    s.grade = Object.fromEntries(c.quiz.map((_, i) => [i, "missed"]));
    expect(store.stepDone(c, "recall")).toBe(true);
    s.repo = Array(c.repoCount - 1).fill(true);
    expect(store.stepDone(c, "build")).toBe(c.repoCount === 0);
    s.repo = Array(c.repoCount).fill(true);
    expect(store.stepDone(c, "build")).toBe(true);
    s.dod = Array(c.doneCount).fill(true);
    s.reviewed = true;
    expect(store.stepsDone(c)).toBe(5);
    expect(store.firstOpenStep(c)).toBe("finish");
    expect(store.status(c)).toBe("active");
    s.s = "done";
    expect(store.status(c)).toBe("done");
    expect(store.isDone(c.id)).toBe(true);
    expect(store.doneCount()).toBe(1);
  });
  it("an unknown step is never done", () => {
    expect(store.stepDone(chunk("1.1"), "nope")).toBe(false);
  });
});

describe("resumeChunk", () => {
  it("starts at the first chunk", () => {
    expect(store.resumeChunk()!.id).toBe(index.chunkOrder[0]);
  });
  it("prefers the last chunk opened, unless it is done", () => {
    store.state.last = "3.2";
    expect(store.resumeChunk()!.id).toBe("3.2");
    store.cw("3.2").s = "done";
    store.cw("2.1").s = "active";
    expect(store.resumeChunk()!.id).toBe("2.1");
  });
  it("returns null when everything is done", () => {
    for (const id of index.chunkOrder) store.cw(id).s = "done";
    expect(store.resumeChunk()).toBeNull();
  });
});

describe("streaks", () => {
  it("count today and the unbroken days before it", () => {
    store.state.activity = { "2026-12-21": 1, "2026-12-20": 3, "2026-12-19": 1, "2026-12-17": 1 };
    expect(store.streak()).toBe(3);
  });
  it("keep yesterday's streak alive until today ends", () => {
    store.state.activity = { "2026-12-20": 1, "2026-12-19": 1 };
    expect(store.streak()).toBe(2);
    store.state.activity = { "2026-12-19": 1 };
    expect(store.streak()).toBe(0);
  });
  it("find the longest run", () => {
    store.state.activity = { "2026-11-01": 1, "2026-11-02": 1, "2026-11-03": 1, "2026-12-20": 1, "2026-12-21": 1 };
    expect(store.longestStreak()).toBe(3);
  });
  it("count an action today", () => {
    store.bump();
    store.bump();
    expect(store.state.activity["2026-12-21"]).toBe(2);
  });
});

describe("review cards", () => {
  it("move up a box when nailed, halve when partly right and restart when missed", () => {
    expect(store.nextInterval({ box: 0 }, "got")).toEqual({ box: 1, days: 7 });
    expect(store.nextInterval({ box: 4 }, "got")).toEqual({ box: 4, days: 120 });
    expect(store.nextInterval({ box: 2 }, "partly")).toEqual({ box: 2, days: 11 });
    expect(store.nextInterval({ box: 0 }, "partly")).toEqual({ box: 0, days: 1 });
    expect(store.nextInterval({ box: 3 }, "missed")).toEqual({ box: 0, days: 1 });
  });
  it("get a card per question, due on the day given, without replacing existing cards", () => {
    const c = chunk("1.1");
    store.state.cards["1.1:0"] = { box: 2, due: "2027-01-01" };
    store.ensureCards(c, "2026-12-22");
    expect(Object.keys(store.state.cards)).toHaveLength(c.quiz.length);
    expect(store.state.cards["1.1:0"].box).toBe(2);
  });
  it("list only cards for questions that exist", () => {
    store.state.cards = { "1.1:0": { box: 0, due: "2026-12-21" }, "1.1:99": { box: 0, due: "2026-12-21" }, "7.9:0": { box: 0, due: "2026-12-21" } };
    expect(store.cardList().map((x) => x.key)).toEqual(["1.1:0"]);
  });
  it("are due on or after their day", () => {
    store.state.cards = { "1.1:0": { box: 0, due: "2026-12-21" }, "1.2:0": { box: 0, due: "2026-12-22" }, "1.3:0": { box: 0, due: "2026-12-01" } };
    expect(store.dueCards().map((x) => x.key).sort()).toEqual(["1.1:0", "1.3:0"]);
  });
  it("are graded: next due day, box, reps and today's activity", () => {
    store.state.cards["1.1:0"] = { box: 1, due: "2026-12-21" };
    store.gradeCard("1.1:0", "got");
    expect(store.state.cards["1.1:0"]).toMatchObject({ box: 2, due: "2027-01-11", last: "2026-12-21", reps: 1 });
    expect(store.state.activity["2026-12-21"]).toBe(1);
    store.gradeCard("nope", "got");
  });
  /** Runs fn with Math.random replaced by a seeded generator, so a failing order can be replayed. */
  function seeded(seed: number, fn: () => void) {
    let x = seed;
    const spy = vi.spyOn(Math, "random").mockImplementation(() => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648));
    try { fn(); } finally { spy.mockRestore(); }
  }
  const touching = (out: { chunk: { id: string } }[]) => out.filter((x, i) => i && x.chunk.id === out[i - 1].chunk.id).length;
  const cards = (ids: string[]) => ids.map((id, i) => ({ key: id + ":" + i, chunk: { id } }));
  it("leave as few cards from one chunk together as possible, whatever the shuffle", () => {
    const lists = [["a", "a", "a", "b"], ["a", "a", "a", "a", "b", "c"], ["a", "a", "b", "b", "c"], ["a", "b", "c"], ["a", "a", "a", "a", "a", "b", "b"]];
    for (const ids of lists) {
      const max = Math.max(...["a", "b", "c"].map((id) => ids.filter((x) => x === id).length));
      const least = Math.max(0, max - (ids.length - max) - 1);
      for (let seed = 1; seed <= 200; seed++) seeded(seed, () => {
        const out = store.interleave(cards(ids));
        expect(out.map((x) => x.key).sort()).toEqual(cards(ids).map((x) => x.key).sort());
        expect(touching(out), `${ids.join("")} with seed ${seed}`).toBe(least);
      });
    }
  });
  it("are interleaved even when one chunk has half the cards", () => {
    const list = ["1.1", "1.1", "1.1", "2.1", "3.1"].map((id, i) => ({ key: id + ":" + i, chunk: { id } }));
    for (let run = 0; run < 50; run++) expect(store.interleave(list).map((x) => x.chunk.id).filter((_, i) => i % 2 === 0)).toEqual(["1.1", "1.1", "1.1"]);
  });
  it("still uses every card when spreading them out is impossible", () => {
    const list = ["1.1", "1.1", "1.1", "2.1"].map((id, i) => ({ key: id + ":" + i, chunk: { id } }));
    expect(store.interleave(list)).toHaveLength(4);
    expect(store.interleave([])).toEqual([]);
  });
  it("are interleaved: same items, and no two from one chunk together when avoidable", () => {
    const list = ["1.1", "1.1", "1.1", "2.1", "2.1", "3.1"].map((id, i) => ({ key: id + ":" + i, chunk: { id } }));
    for (let run = 0; run < 50; run++) {
      const out = store.interleave(list);
      expect(out.map((x) => x.key).sort()).toEqual(list.map((x) => x.key).sort());
      for (let i = 1; i < out.length; i++) expect(out[i].chunk.id).not.toBe(out[i - 1].chunk.id);
    }
  });
});

describe("the 12 week plan", () => {
  it("is off until a start date is set", () => {
    expect(store.weekInfo()).toBeNull();
  });
  it("puts the learner in week 1 on their first day, with nothing behind", () => {
    store.state.startDate = "2026-12-21";
    expect(store.weekInfo()!.ids).toEqual(["0.1", "1.1", "1.2", "1.3"]);
    expect(store.weekInfo()).toMatchObject({ n: 1, idx: 1, total: index.weeks.length, behind: [], before: false, after: false });
  });
  it("lists chunks from earlier weeks that are not done yet", () => {
    store.state.startDate = "2026-12-07";
    store.cw("0.1").s = "done";
    const w = store.weekInfo()!;
    expect(w.n).toBe(3);
    expect(w.behind).toEqual(["1.1", "1.2", "1.3", "2.1", "2.2", "2.3"]);
  });
  it("handles a start date in the future and a finished plan", () => {
    store.state.startDate = "2027-01-04";
    expect(store.weekInfo()).toMatchObject({ before: true, idx: 1 });
    store.state.startDate = "2026-01-01";
    expect(store.weekInfo()).toMatchObject({ after: true, idx: index.weeks.length });
    expect(store.weekInfo()!.behind).toHaveLength(index.chunkOrder.length);
  });
});
