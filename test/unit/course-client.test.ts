import { beforeEach, describe, expect, it } from "vitest";
import { getCourseData } from "../../src/lib/course";
import { modHue as buildHue } from "../../src/lib/view";
import { loadClient } from "../helpers/client";

const { course: built } = await getCourseData();
let course: Awaited<ReturnType<typeof loadClient>>["course"];
beforeEach(async () => { ({ course } = await loadClient({ root: "/agency/" })); });

describe("the course in the browser", () => {
  it("reads the index embedded in the page", () => {
    expect(course.chunks.map((c) => c.id)).toEqual(built.chunkOrder);
    expect(course.byId["2.2"].id).toBe("2.2");
    expect(course.PAGE).toBe("home");
  });
  it("links chunks from the site root", () => {
    expect(course.chunkHref("2.2")).toBe("/agency/chunks/2.2/");
    expect(course.chunkHref("2.2", "build")).toBe("/agency/chunks/2.2/#build");
  });
  it("colours modules the same as the build", () => {
    for (const m of built.modules) expect(course.modHue(m.id)).toBe(buildHue(built, m.id));
  });
  it("steps through chunks in order", () => {
    expect(course.neighbour("0.1", -1)).toBeNull();
    expect(course.neighbour("0.1", 1).id).toBe(built.chunkOrder[1]);
    expect(course.neighbour("7.9", 1)).toBeNull();
  });
  it("escapes the approach chip", () => {
    const chip = course.approachChip({ approach: '<img src=x onerror="1">' });
    expect(chip).not.toContain("<img");
    expect(chip).toContain("&lt;img");
  });
});

describe("chunk ids in text", () => {
  it("reads ids and ranges, in course order, once each", () => {
    expect(course.idsInText("5.1 to 5.4")).toEqual(["5.1", "5.2", "5.3", "5.4"]);
    expect(course.idsInText("2.3, 2.1 and 2.1 again")).toEqual(["2.1", "2.3"]);
    expect(course.idsInText("version 1.10 and 7.9")).toEqual([]);
  });
  it("reads a week's chunks from both columns", () => {
    expect(course.weekChunks(["1", "0.1 Setup, 1.1, 1.2", "1.3 the next day"])).toEqual(["0.1", "1.1", "1.2", "1.3"]);
    expect(course.weekChunks(["4", "3.4, 3.5", "3.5 interleaves"])).toEqual(["3.4", "3.5"]);
  });
  it("reads prerequisites: chunks, modules and milestones before this chunk", () => {
    const c = (prereq: string, id = "6.1") => course.prereqIds({ id, prereq });
    expect(c("2.2 and 3.1")).toEqual(["2.2", "3.1"]);
    expect(c("Module 1")).toEqual(["1.1", "1.2", "1.3"]);
    expect(c("Modules 0 and 1")).toEqual(["0.1", "1.1", "1.2", "1.3"]);
    expect(c("Milestone 1")).toEqual(["4.5"]);
    expect(c("About 21 days after Modules 1 to 3.")).toEqual(["1.1", "1.2", "1.3", "2.1", "2.2", "2.3", "3.1", "3.2", "3.3", "3.4", "3.5"]);
    expect(c("6.1 itself and 8.2 later")).toEqual([]);
    expect(c("None.")).toEqual([]);
  });
});
