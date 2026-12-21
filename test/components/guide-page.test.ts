import { describe, expect, it } from "vitest";
import GuidePage from "../../src/components/GuidePage.astro";
import { getCourseData } from "../../src/lib/course";
import { APPROACHES } from "../../src/lib/method.js";
import { LEAKS, dom, render } from "../helpers/render";

const { course, chunks } = await getCourseData();
const html = await render(GuidePage, { course, chunks });
const doc = dom(html);
const card = (label: string) => [...doc.querySelectorAll("figure.code")].find((f) => f.querySelector(".code-lang")!.textContent === label);

describe("guide", () => {
  it("shows REVIEWER.md in full", () => {
    expect(card("REVIEWER.md")!.querySelector("pre")!.textContent).toBe(course.reviewerMd);
  });
  it("shows the same repo layout as chunk 0.1", () => {
    const setup = chunks[0].code!.find((k) => k.text.startsWith("agents-learning/"))!.text;
    const top = (layout: string) => layout.split("\n").slice(1).filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim().split(/\s+/)[0]);
    expect(top(card("Repo layout")!.querySelector("pre")!.textContent!)).toEqual(top(setup));
  });
  it("shows the same files in its branch example as chunk 2.2 commits", () => {
    const adds = (t: string) => t.split("\n").filter((l) => l.startsWith("git add ")).flatMap((l) => l.split(/\s+/).slice(2)).sort();
    const flow = [...doc.querySelectorAll("#reviewer figure.code pre")].map((p) => p.textContent!).find((t) => t.includes("git checkout -b chunk-2.2"))!;
    expect(adds(flow)).toEqual(adds(chunks.find((c) => c.id === "2.2")!.commit));
  });
  it("lists every resource and states the right count", () => {
    expect(doc.querySelectorAll("#post-resources a")).toHaveLength(course.postResources.length);
    expect(doc.getElementById("post-resources")!.textContent).toContain(`All ${course.postResources.length} links`);
    expect(doc.querySelectorAll("#learning-sources a")).toHaveLength(course.learningSources.length);
  });
  it("has every week of the schedule", () => {
    expect(doc.querySelectorAll("#schedule tbody tr")).toHaveLength(course.weeks.length);
  });
  it("explains every learning approach", () => {
    for (const a of Object.values(APPROACHES)) expect(doc.getElementById("how-this-teaches")!.textContent).toContain(a.label);
  });
  it("has an anchor for every in-page link", () => {
    for (const a of doc.querySelectorAll('a[href^="#"]')) expect(doc.getElementById(a.getAttribute("href")!.slice(1)), a.getAttribute("href")!).not.toBeNull();
  });
  it("never shows a missing value or an unknown icon", () => {
    expect(doc.body.textContent).not.toMatch(LEAKS);
    expect(html).not.toMatch(/<svg class="ico[^"]*"[^>]*><\/svg>/);
  });
});
