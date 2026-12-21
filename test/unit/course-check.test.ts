import { describe, expect, it } from "vitest";
import { checkCourse, getCourseData, getCourseIndex } from "../../src/lib/course";
import { repoPath } from "../../src/lib/method.js";

const { course, chunks } = await getCourseData();
const entries = () => chunks.map((c) => ({ id: c.id, data: structuredClone(c) }));
const fails = (c: typeof course, e: ReturnType<typeof entries>, msg: RegExp) => expect(() => checkCourse(c, e)).toThrow(msg);

describe("checkCourse", () => {
  it("accepts the real course and returns chunks in chunkOrder", () => {
    expect(checkCourse(course, entries().reverse()).map((c) => c.id)).toEqual(course.chunkOrder);
  });
  it("rejects a chunk listed twice", () => {
    fails({ ...course, chunkOrder: [...course.chunkOrder, "0.1"] }, entries(), /chunkOrder lists 0\.1 more than once/);
  });
  it("rejects a listed chunk with no file", () => {
    fails(course, entries().filter((e) => e.id !== "2.2"), /chunkOrder lists 2\.2 but .*2\.2\.json does not exist/);
  });
  it("rejects a chunk file that is not listed", () => {
    fails({ ...course, chunkOrder: course.chunkOrder.filter((id) => id !== "2.2") }, entries(), /2\.2\.json is not listed in chunkOrder/);
  });
  it("rejects an id that does not match its file name", () => {
    const e = entries();
    e[3].data.id = "9.9";
    fails(course, e, /has id "9\.9", it should match the file name/);
  });
  it("rejects an unknown module", () => {
    const e = entries();
    e[0].data.mod = "m42";
    fails(course, e, /refers to unknown module m42/);
  });
  it("rejects a gate after an unknown chunk", () => {
    fails({ ...course, gates: [...course.gates, { id: "gx", after: "7.9", heading: "x", prompt: "x" }] }, entries(), /gate gx comes after unknown chunk 7\.9/);
  });
  it("rejects duplicate module and gate ids", () => {
    fails({ ...course, modules: [...course.modules, course.modules[0]] }, entries(), /module id m0 is used more than once/);
    fails({ ...course, gates: [...course.gates, course.gates[0]] }, entries(), /gate id g0 is used more than once/);
  });
  it("rejects a module with no chunks", () => {
    fails({ ...course, modules: [...course.modules, { id: "m10", label: "10. Extra", goal: "x" }] }, entries(), /module m10 has no chunks/);
  });
  it("lists every problem at once", () => {
    const e = entries();
    e[0].data.mod = "m42";
    e[1].data.mod = "m43";
    expect(() => checkCourse(course, e)).toThrow(/m42[\s\S]*m43/);
  });
});

describe("getCourseIndex", async () => {
  const index = await getCourseIndex();
  it("has one entry per chunk, in order", () => {
    expect(index.chunks.map((c) => c.id)).toEqual(course.chunkOrder);
    expect(index.chunkOrder).toEqual(course.chunkOrder);
  });
  it("counts what the page draws", () => {
    for (const c of chunks) {
      const x = index.chunks.find((y) => y.id === c.id)!;
      expect(x.repoCount).toBe(c.repo.length);
      expect(x.doneCount).toBe(c.done.length);
      expect(x.quiz).toEqual(c.quiz);
      expect(x.repoPaths).toEqual(c.repo.map(repoPath));
    }
  });
  it("leaves chunk bodies out, so every page stays small", () => {
    for (const c of index.chunks) for (const k of ["explain", "code", "reviewPrompt", "done", "repo"]) expect(c).not.toHaveProperty(k);
    expect(JSON.stringify(index).length).toBeLessThan(60_000);
  });
});
