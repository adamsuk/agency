import { describe, expect, it } from "vitest";
import { APPROACHES, APPROACH_KEYS, ICONS, MILESTONES, STEPS, approachKey, esc, icon, repoPath } from "../../src/lib/method.js";

describe("repoPath", () => {
  it("reads the file or folder a Build item asks for", () => {
    expect(repoPath("notes/2.1-loop.md: what an agent loop is")).toBe("notes/2.1-loop.md");
    expect(repoPath("exercises/2.2-faded/: the finished loop")).toBe("exercises/2.2-faded/");
    expect(repoPath("In agents-learning: retrieval/3.1.md")).toBe("retrieval/3.1.md");
    expect(repoPath("reflections/4.5-memo.md.")).toBe("reflections/4.5-memo.md");
    expect(repoPath("reviews/1.3-day7.md, answered cold")).toBe("reviews/1.3-day7.md");
    expect(repoPath("REVIEWER.md: the reviewer instructions")).toBe("REVIEWER.md");
  });
  it("skips shared files and anything outside agents-learning's folders", () => {
    expect(repoPath("reviews/revisit.md: updated.")).toBeNull();
    expect(repoPath("README.md: add a row for 2.1")).toBeNull();
    expect(repoPath("REVIEWER.md with the reviewer instructions")).toBeNull();
    expect(repoPath("Read REVIEWER.md: then start")).toBeNull();
    expect(repoPath("Capstone repo or branch: the change.")).toBeNull();
    expect(repoPath("Create the repo and folders above.")).toBeNull();
    expect(repoPath("See notes/2.1.md later")).toBeNull();
  });
});

describe("approachKey", () => {
  it("picks the approach named first", () => {
    expect(approachKey("Worked, then faded, examples")).toBe("worked");
    expect(approachKey("Retrieval practice, then a worked example")).toBe("retrieval");
    expect(approachKey("Spaced retrieval")).toBe("spaced");
    expect(approachKey("Interleaving across modules")).toBe("interleave");
    expect(approachKey("Accountability and a visible record")).toBe("account");
    expect(approachKey("Feynman write-up")).toBe("feynman");
    expect(approachKey("Deliberate practice")).toBe("project");
  });
  it("falls back to elaboration", () => {
    expect(approachKey("")).toBe("elaborate");
    expect(approachKey(undefined)).toBe("elaborate");
    expect(approachKey("Something new")).toBe("elaborate");
  });
  it("only names approaches that exist", () => {
    for (const [key] of APPROACH_KEYS) expect(APPROACHES).toHaveProperty(key as string);
  });
});

describe("esc", () => {
  it("escapes markup and quotes", () => {
    expect(esc(`<a href="x">Tom & Jerry</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/a&gt;");
  });
  it("treats null and undefined as empty", () => {
    expect(esc(null)).toBe("");
    expect(esc(undefined)).toBe("");
    expect(esc(0)).toBe("0");
  });
});

describe("icon", () => {
  it("draws a known icon, hidden from screen readers", () => {
    const svg = icon("check", "big");
    expect(svg).toContain('class="ico big"');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain(ICONS.check);
  });
  it("draws an empty icon for an unknown name rather than failing", () => {
    expect(icon("nope")).toMatch(/<svg[^>]*><\/svg>$/);
  });
  it("has every icon the steps, approaches and milestones use", () => {
    for (const s of STEPS) expect(ICONS).toHaveProperty(s.icon);
    for (const a of Object.values(APPROACHES)) expect(ICONS).toHaveProperty(a.icon);
  });
});

describe("the method", () => {
  it("has the five steps in order", () => {
    expect(STEPS.map((s) => s.id)).toEqual(["learn", "recall", "build", "check", "review"]);
  });
  it("numbers milestones 1 to 3 with matching ids", () => {
    MILESTONES.forEach((m, i) => {
      expect(m.n).toBe(i + 1);
      expect(m.id).toBe(`milestone-${i + 1}`);
    });
  });
});
