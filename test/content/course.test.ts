/* Checks on the course content itself, beyond the schema in src/content.config.ts (which the
   build and these tests both apply). Each one is a mistake a learner could otherwise hit, such
   as a review prompt asking for a file no chunk told them to create. */
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { getCourseData, getCourseIndex } from "../../src/lib/course";
import { APPROACHES, APPROACH_KEYS, MILESTONES, approachKey, repoPath } from "../../src/lib/method.js";
import { parseMins } from "../../src/scripts/lib/util.js";
import { loadClient } from "../helpers/client";

const { course, chunks } = await getCourseData();
const order = course.chunkOrder;
const pos = (id: string) => order.indexOf(id);
const modNumber = (mod: string) => Number(mod.slice(1));
const { course: client } = await loadClient();

/** Every piece of prose in a chunk, by where it is. */
function prose(c: (typeof chunks)[number]) {
  return {
    objective: c.objective, prereq: c.prereq, approach: c.approach, why: c.why, title: c.title,
    ...Object.fromEntries(c.explain.map((t, i) => [`explain ${i}`, t])),
    ...Object.fromEntries(c.repo.map((t, i) => [`repo ${i}`, t])),
    ...Object.fromEntries(c.done.map((t, i) => [`done ${i}`, t])),
    ...Object.fromEntries((c.concepts ?? []).map((t, i) => [`concept ${i}`, t])),
    ...Object.fromEntries(c.quiz.flatMap((q, i) => [[`quiz ${i} q`, q.q], [`quiz ${i} a`, q.a]])),
    ...(c.example ? { example: c.example } : {})
  } as Record<string, string>;
}

describe("structure", () => {
  it("numbers modules 0, 1, 2 and so on, with labels to match", () => {
    course.modules.forEach((m, i) => {
      expect(m.id).toBe(`m${i}`);
      expect(m.label).toMatch(new RegExp(`^${i}\\. \\S`));
    });
  });
  it("puts each chunk in the module its id says, in order", () => {
    for (const c of chunks) expect(c.id.split(".")[0], c.id).toBe(String(modNumber(c.mod)));
    const key = (id: string) => id.split(".").map(Number);
    for (let i = 1; i < order.length; i++) {
      const [am, an] = key(order[i - 1]), [bm, bn] = key(order[i]);
      expect(bm === am ? bn === an + 1 : bm === am + 1 && bn === 1, `${order[i - 1]} then ${order[i]}`).toBe(true);
    }
  });
  it("states the real counts and times in the course summary", () => {
    const times = chunks.flatMap((c) => (c.time.match(/\d+/g) ?? []).map(Number));
    expect(course.meta).toContain(`${course.modules.length} modules, ${chunks.length} chunks of ${Math.min(...times)} to ${Math.max(...times)} minutes`);
    const free = course.postResources.filter((r) => !/paid/i.test(r.title));
    expect(course.meta).toContain(`list of ${free.length} free resources`);
  });
  it("numbers the post's resources 1, 2, 3 and so on", () => {
    expect(course.postResources.map((r) => r.n)).toEqual(course.postResources.map((_, i) => String(i + 1)));
  });
});

describe("times", () => {
  it.each(chunks.map((c) => [c.id, c.time]))("%s takes a time in minutes the site can read: %s", (_, time) => {
    expect(time).toMatch(/^\d+( to \d+)? minutes(, .+)?$/);
    const [a, b = a] = (time.match(/\d+/g) ?? []).map(Number);
    expect(a).toBeLessThanOrEqual(b);
    expect(parseMins(time)).toBeGreaterThanOrEqual(15);
    expect(parseMins(time)).toBeLessThanOrEqual(120);
  });
});

describe("files the learner is asked for", () => {
  // A path to a file or folder in a repo: notes/2.2-faded.md, exercises/2.2-faded/, REVIEWER.md, .env.
  const PATH = /(?<![\w/.-])((?:[\w.-]+\/)*(?:[\w.-]*\w\.(?:md|py|json|jsonl|txt|ya?ml|toml|csv|sh|js|ts|ipynb)|\.env|Dockerfile|Makefile)|(?:notes|retrieval|exercises|reviews|reflections)\/[\w./-]*)/g;
  // A folder at the end of a sentence, "reviews/.", is the folder.
  // An example after "e.g." is not a file to create: "notes/  one file per chunk, e.g. notes/1.1-foundations.md".
  const paths = (text: string) => [...text.replace(/\be\.g\. \S+/g, "").matchAll(PATH)].map((m) => m[1].replace(/\/\.$/, "/"));
  /** Only a Build item or a code block creates a file. Prose that mentions one does not. */
  const creates = (c: (typeof chunks)[number]) => [...c.repo, ...(c.code ?? []).map((k) => k.text)].flatMap(paths);
  const introducedBy = new Map<string, string>();
  const knownAfter = new Map<string, Set<string>>();
  for (const c of chunks) {
    for (const p of creates(c)) if (!introducedBy.has(p)) introducedBy.set(p, c.id);
    knownAfter.set(c.id, new Set(introducedBy.keys()));
  }
  const missing = (texts: string[], id: string) => {
    const known = knownAfter.get(id)!;
    return [...new Set(texts.flatMap(paths))].filter((p) => !known.has(p) && !(p.endsWith("/") && [...known].some((k) => k.startsWith(p))));
  };

  it.each(chunks.map((c) => [c.id, c]))("%s only asks for files this chunk or an earlier one has you create", (_, c) => {
    expect(missing([c.reviewPrompt, ...c.done], c.id)).toEqual([]);
  });
  it.each(chunks.map((c) => [c.id, c]))("%s only commits files this chunk or an earlier one has you create", (_, c) => {
    const added = c.commit.split("\n").filter((l) => /^\s*git add /.test(l)).flatMap((l) => l.trim().split(/\s+/).slice(2)).filter((w) => w !== "." && w !== "-A");
    const known = knownAfter.get(c.id)!;
    for (const a of added) expect([...known].some((k) => k === a || k.startsWith(a.replace(/\/?$/, "/"))), a).toBe(true);
  });
  it.each(course.gates.map((g) => [g.id, g]))("stage gate %s only asks for files created by the time it runs", (_, g) => {
    expect(missing([g.heading, g.prompt], g.after)).toEqual([]);
  });
  it("REVIEWER.md, which every review prompt follows, is a Build item and a done item of the first chunk", () => {
    expect(chunks.every((c) => c.reviewPrompt.includes("follow REVIEWER.md"))).toBe(true);
    expect(chunks[0].repo.some((r) => r.startsWith("REVIEWER.md"))).toBe(true);
    expect(chunks[0].done.some((d) => d.includes("REVIEWER.md"))).toBe(true);
    expect(introducedBy.get("REVIEWER.md")).toBe(order[0]);
  });
  it("gives every chunk's own files a unique path, so a found file ticks one item only", () => {
    const owner = new Map<string, string>();
    for (const c of chunks) for (const p of c.repo.map(repoPath)) if (p) {
      expect(owner.get(p), `${p} in ${c.id} and ${owner.get(p)}`).toBeUndefined();
      owner.set(p, c.id);
    }
  });
  it.each(chunks.map((c) => [c.id, c]))("%s commits every file its Build step names", (_, c) => {
    const adds = c.commit.split("\n").filter((l) => /^\s*git add /.test(l)).join(" ");
    expect(adds, "the commit command never runs git add").not.toBe("");
    if (/git add (\.|-A)(\s|$)/.test(adds)) return;
    const added = adds.split(/\s+/).filter((w) => w && !["git", "add"].includes(w));
    for (const p of c.repo.map(repoPath)) if (p) expect(added.some((a) => p === a || p.startsWith(a.replace(/\/?$/, "/")) || a === p.replace(/\/$/, "")), p).toBe(true);
  });
});

describe("tools the learner needs", () => {
  // Commands any shell has, and the tools each chunk may assume once they are named.
  const SHELL = new Set(["cd", "mkdir", "touch", "cp", "mv", "ls", "cat", "echo", "rm", "export", "source", "git"]);
  const TOOLS: Record<string, RegExp> = { gh: /GitHub CLI|\bgh\b/, uv: /\buv\b/, claude: /Claude Code/, python: /\bPython\b/, python3: /\bPython\b/, pytest: /\bpytest\b/ };
  /** What the learner has been told to have by this chunk: every "Before you start" so far. */
  const told = (id: string) => chunks.slice(0, pos(id) + 1).map((c) => c.prereq).join(" ");
  const commands = (t: string) => t.split("\n").map((l) => l.replace(/#.*$/, "").trim()).filter(Boolean)
    .flatMap((l) => l.split(/&&|\|\||;|\|/)).map((p) => p.trim().split(/\s+/).find((w) => !/^\w+=/.test(w))).filter((w): w is string => !!w);
  it.each(chunks.map((c) => [c.id, c]))("%s only runs commands the learner has been told to have", (_, c) => {
    const shell = [...(c.code ?? []).filter((k) => k.lang === "bash").map((k) => k.text), c.commit];
    for (const cmd of shell.flatMap(commands)) {
      if (SHELL.has(cmd)) continue;
      expect(TOOLS[cmd], `${cmd} is not a known tool: add it to TOOLS with how it is named`).toBeDefined();
      expect(told(c.id), `${cmd} is used before a chunk says to install it`).toMatch(TOOLS[cmd]);
    }
    if ((c.code ?? []).some((k) => k.lang === "python")) expect(told(c.id), "Python code before Python is asked for").toMatch(TOOLS.python);
  });
});

describe("review prompts", () => {
  it.each(chunks.map((c) => [c.id, c]))("%s's prompt matches the chunk", (_, c) => {
    const p = c.reviewPrompt;
    expect(p.startsWith(`Review my work for chunk ${c.id}, ${c.title}.\nLearning objective: ${c.objective}\nLearning approach: ${c.approach}.`)).toBe(true);
    const list = (heading: string) => {
      const block = p.split(`${heading}:\n`)[1];
      expect(block, `no "${heading}" section`).toBeDefined();
      return block.split("\n\n")[0].split("\n").map((l) => l.replace(/^- /, ""));
    };
    expect(list("Files and repos for this chunk")).toEqual(c.repo);
    expect(list("Definition of done")).toEqual(c.done);
    expect(p).toContain("Rules: follow REVIEWER.md.");
    expect(p).toContain("Grade each definition-of-done item");
  });
});

describe("links between chunks", () => {
  it.each(chunks.map((c) => [c.id, c]))("%s's prerequisites name only earlier chunks, modules and milestones", (_, c) => {
    expect(c.prereq, "list modules as \"Modules 2 and 3\" or \"Modules 4 to 7\", which the site can read").not.toMatch(/Modules \d+,/);
    // Chunk ids, not version numbers such as Python 3.11.
    for (const id of c.prereq.match(/(?<!Python )\b\d+\.\d+\b/g) ?? []) {
      expect(pos(id), `${id} does not exist`).toBeGreaterThanOrEqual(0);
      expect(pos(id), `${id} comes later`).toBeLessThan(pos(c.id));
    }
    for (const m of c.prereq.matchAll(/Modules? (\d+)(?: (?:and|to) (\d+))?/g)) for (const n of [m[1], m[2]].filter(Boolean).map(Number)) {
      expect(n, `Module ${n}`).toBeLessThan(course.modules.length);
      // A review chunk can rely on the earlier chunks of its own module.
      expect(n, `Module ${n} comes after ${c.id}`).toBeLessThanOrEqual(modNumber(c.mod));
    }
    for (const m of c.prereq.matchAll(/Milestone (\d+)/g)) {
      const ms = MILESTONES[Number(m[1]) - 1];
      expect(ms, `Milestone ${m[1]}`).toBeDefined();
      expect(pos(ms.chunk)).toBeLessThan(pos(c.id));
    }
    if (c.id !== order[0]) expect(client.prereqIds(c).length + (/earlier modules/i.test(c.prereq) ? 1 : 0), "no earlier chunk found in the prerequisites").toBeGreaterThan(0);
  });
  it.each(chunks.map((c) => [c.id, c]))("%s mentions only chunks and modules that exist", (_, c) => {
    for (const [where, t] of Object.entries(prose(c))) {
      for (const m of t.matchAll(/\b[Cc]hunks? (\d+\.\d+)/g)) expect(pos(m[1]), `${where}: ${m[0]}`).toBeGreaterThanOrEqual(0);
      for (const m of t.matchAll(/\bModules? (\d+)/g)) expect(Number(m[1]), `${where}: ${m[0]}`).toBeLessThan(course.modules.length);
      for (const m of t.matchAll(/\bMilestone (\d+)/g)) expect(MILESTONES[Number(m[1]) - 1], `${where}: ${m[0]}`).toBeDefined();
    }
  });
});

describe("the 12 week plan", () => {
  it("numbers weeks 1, 2, 3 and so on", () => {
    expect(course.weeks.map((w) => w[0])).toEqual(course.weeks.map((_, i) => String(i + 1)));
  });
  it("puts every chunk in exactly one week, in course order", () => {
    const planned = course.weeks.flatMap((w) => client.weekChunks(w));
    expect(planned).toEqual(order);
  });
  it("names only chunks that exist", () => {
    for (const w of course.weeks) for (const id of `${w[1]} ${w[2]}`.match(/\b\d+\.\d+\b/g) ?? []) expect(pos(id), `week ${w[0]}: ${id}`).toBeGreaterThanOrEqual(0);
  });
});

describe("stage gates and milestones", () => {
  it("ends every module with a stage gate", () => {
    for (const m of course.modules) {
      const last = chunks.filter((c) => c.mod === m.id).at(-1)!;
      expect(course.gates.some((g) => g.after === last.id), `${m.id} ends at ${last.id}`).toBe(true);
    }
  });
  it("gives every milestone its own gate, on its chunk", () => {
    for (const ms of MILESTONES) {
      expect(pos(ms.chunk), ms.id).toBeGreaterThanOrEqual(0);
      expect(course.gates.some((g) => g.after === ms.chunk && g.id === `m${ms.n}gate`), ms.id).toBe(true);
    }
  });
  it("places every gate after a chunk that exists", () => {
    for (const g of course.gates) expect(pos(g.after), g.id).toBeGreaterThanOrEqual(0);
  });
});

describe("learning approaches", () => {
  it.each(chunks.map((c) => [c.id, c.approach]))("%s names an approach the site knows: %s", (_, approach) => {
    expect(APPROACH_KEYS.some(([, re]) => (re as RegExp).test(approach.toLowerCase()))).toBe(true);
    expect(APPROACHES).toHaveProperty(approachKey(approach));
  });
});

describe("code blocks", () => {
  const blocks = chunks.flatMap((c) => (c.code ?? []).map((k, i) => [`${c.id} block ${i + 1} (${k.lang})`, k] as const));
  // Python examples are parsed with python3, which CI has. Without it locally, say so rather than pass.
  const python = spawnSync("python3", ["--version"]).status === 0;
  it("can check Python examples (needs python3 on the PATH)", () => {
    expect(python, "python3 was not found, so Python examples can not be checked: install Python 3").toBe(true);
  });
  it.each(blocks)("%s is valid", (_, k) => {
    if (k.lang === "json") {
      // Examples may hold several objects with // comments between them.
      const docs = k.text.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n").split(/\n\s*\n/).filter((d) => d.trim());
      for (const d of docs) expect(() => JSON.parse(d), d.slice(0, 60)).not.toThrow();
    }
    if (k.lang === "bash") {
      const r = spawnSync("bash", ["-n"], { input: k.text });
      expect(r.stderr.toString()).toBe("");
    }
    if (k.lang === "python" && python) {
      const r = spawnSync("python3", ["-c", "import ast, sys; ast.parse(sys.stdin.read())"], { input: k.text });
      expect(r.stderr.toString()).toBe("");
    }
  });
  it.each(chunks.map((c) => [c.id, c.commit]))("%s's commit command is valid shell", (_, commit) => {
    expect(spawnSync("bash", ["-n"], { input: commit }).stderr.toString()).toBe("");
  });
});

describe("links", () => {
  const all = [
    ...chunks.flatMap((c) => c.deeper.map((l) => [c.id, l.href] as const)),
    ...course.postResources.map((r) => ["post resources", r.href] as const),
    ...course.learningSources.map((r) => ["learning sources", r.href] as const)
  ];
  it.each(all)("%s links securely to %s", (_, href) => {
    expect(href).toMatch(/^https:\/\/[^\s]+$/);
  });
  it("does not repeat a link within a chunk", () => {
    for (const c of chunks) {
      const hrefs = c.deeper.map((l) => l.href);
      expect(new Set(hrefs).size, c.id).toBe(hrefs.length);
    }
  });
});

describe("writing", () => {
  const texts = [
    ...chunks.flatMap((c) => Object.entries(prose(c)).map(([w, t]) => [`${c.id} ${w}`, t] as const)),
    ...chunks.map((c) => [`${c.id} reviewPrompt`, c.reviewPrompt] as const),
    ...course.modules.flatMap((m) => [[`${m.id} label`, m.label], [`${m.id} goal`, m.goal]] as const),
    ...course.gates.map((g) => [`gate ${g.id}`, g.heading + "\n" + g.prompt] as const),
    ["REVIEWER.md", course.reviewerMd] as const,
    ["meta", course.meta] as const
  ];
  it.each(texts)("%s follows the house style", (_, t) => {
    expect(t, "em or en dash").not.toMatch(/[\u2013\u2014]/);
    expect(t, "curly quote or ellipsis character").not.toMatch(/[\u2018\u2019\u201c\u201d\u2026]/);
    // TODO is fine: exercise skeletons mark the gaps to fill with it.
    expect(t, "placeholder").not.toMatch(/\b(TBD|FIXME|XXX|lorem ipsum)\b|\[(link|citation needed)\]/i);
    expect(t, "space at the end of a line").not.toMatch(/[ \t]+$/m);
    expect(t, "double space").not.toMatch(/\S {2,}\S/);
    expect(t, "space before punctuation").not.toMatch(/\w [,.;:?!](\s|$)/);
    expect(t, "repeated word").not.toMatch(/\b(\w{2,}) \1\b/i);
  });
  it.each(chunks.map((c) => [c.id, c]))("%s's questions and answers differ, and end like sentences", (_, c) => {
    for (const q of c.quiz) {
      expect(q.a.trim()).not.toBe(q.q.trim());
      expect(q.q).toMatch(/[.?:]$/);
      expect(q.a).toMatch(/[.?)!]$|`$/);
    }
  });
});

describe("the index every page carries", async () => {
  const index = await getCourseIndex();
  it("knows the folder or file of every Build item it can check", () => {
    for (const c of index.chunks) expect(c.repoPaths).toHaveLength(c.repoCount);
  });
});
