import { describe, expect, it } from "vitest";
import ChunkPage from "../../src/components/ChunkPage.astro";
import { getCourseData } from "../../src/lib/course";
import { STEPS } from "../../src/lib/method.js";
import { ROOT, chunkUrl } from "../../src/lib/paths";
import { LEAKS, dom, render } from "../helpers/render";

const { course, chunks } = await getCourseData();
const pages = await Promise.all(chunks.map(async (c) => ({ c, html: await render(ChunkPage, { chunk: c, course, chunks }) })));

describe.each(pages)("chunk $c.id", ({ c, html }) => {
  const doc = dom(html);
  const text = (sel: string) => [...doc.querySelectorAll(sel)].map((e) => e.textContent!.trim());

  it("shows the title, objective, time and prerequisites", () => {
    expect(doc.querySelector("h1")!.textContent).toBe(c.title);
    expect(doc.querySelector(".objective")!.textContent).toContain(c.objective);
    expect(html).toContain(c.time);
    expect(doc.querySelector("[data-prereq]")!.textContent).toContain(c.prereq.replace(/\s+/g, " ").trim().slice(0, 20));
  });
  it("has the five steps in order", () => {
    expect([...doc.querySelectorAll("section.step")].map((s) => s.id)).toEqual(STEPS.map((s) => s.id));
  });
  it("draws every explanation, question, Build item and done item", () => {
    expect(doc.querySelectorAll(".qcard")).toHaveLength(c.quiz.length);
    expect(doc.querySelectorAll('[data-check^="repo:"]')).toHaveLength(c.repo.length);
    expect(doc.querySelectorAll('[data-check^="dod:"]')).toHaveLength(c.done.length);
    c.repo.forEach((_, j) => expect(doc.querySelector(`[data-check="repo:${j}"]`)).not.toBeNull());
    c.done.forEach((_, j) => expect(doc.querySelector(`[data-check="dod:${j}"]`)).not.toBeNull());
    c.quiz.forEach((_, j) => expect(doc.getElementById(`ans-${j}`)).not.toBeNull());
    for (const q of c.quiz) expect(text(".qcard").some((t) => t.includes(q.q))).toBe(true);
    for (const p of c.explain) expect(doc.getElementById("learn")!.textContent).toContain(p.slice(0, 40));
  });
  it("shows every code block and the commit command", () => {
    expect(doc.querySelectorAll("figure.code").length).toBeGreaterThanOrEqual((c.code?.length ?? 0) + 2);
    expect(doc.getElementById("build")!.textContent).toContain(c.commit.split("\n")[0]);
  });
  it("shows the full reviewer prompt", () => {
    const label = [...doc.querySelectorAll("figure.code")].find((f) => f.querySelector(".code-lang")!.textContent === "Reviewer prompt");
    expect(label).toBeDefined();
    expect(label!.querySelector("pre")!.textContent).toBe(c.reviewPrompt);
  });
  it("shows REVIEWER.md in full in the first chunk's Build step, and nowhere else", () => {
    const card = [...doc.getElementById("build")!.querySelectorAll("figure.code")].find((f) => f.querySelector(".code-lang")!.textContent === "REVIEWER.md");
    expect(!!card).toBe(c.id === chunks[0].id);
    if (card) expect(card.querySelector("pre")!.textContent).toBe(course.reviewerMd);
  });
  it("shows REVIEWER.md in full when the chunk asks you to add it", () => {
    const card = [...doc.querySelectorAll("figure.code")].find((f) => f.querySelector(".code-lang")!.textContent === "REVIEWER.md");
    expect(!!card).toBe(c.repo.some((r) => r.includes("REVIEWER.md")));
    if (card) expect(card.querySelector("pre")!.textContent).toBe(course.reviewerMd);
  });
  it("offers each stage gate that follows this chunk", () => {
    for (const g of course.gates.filter((x) => x.after === c.id)) expect(doc.getElementById(`gate-${g.id}`)).not.toBeNull();
  });
  it("links only to pages that exist, and to anchors on this page", () => {
    const pagesBuilt = new Set([...chunks.map((x) => chunkUrl(x.id)), ROOT + "index.html", ROOT + "guide.html", ROOT + "review.html", ROOT + "progress.html"]);
    for (const a of doc.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href")!;
      if (/^https:\/\//.test(href)) continue;
      if (href.startsWith("#")) { expect(doc.getElementById(href.slice(1)), href).not.toBeNull(); continue; }
      expect(href.startsWith(ROOT), href).toBe(true);
      expect(pagesBuilt.has(href.split("#")[0]), href).toBe(true);
    }
  });
  it("opens outside links in a new tab, safely", () => {
    for (const a of doc.querySelectorAll('a[href^="http"]')) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
  });
  it("never shows a missing value or an unknown icon", () => {
    expect(doc.body.textContent).not.toMatch(LEAKS);
    expect(html).not.toMatch(/<svg class="ico[^"]*"[^>]*><\/svg>/);
  });
  it("gives every form field a unique id and a label", () => {
    const ids = [...doc.querySelectorAll("[id]")].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of doc.querySelectorAll("textarea, input")) {
      const labelled = f.closest("label") || (f.id && doc.querySelector(`label[for="${f.id}"]`)) || f.getAttribute("aria-label") || f.getAttribute("aria-labelledby");
      expect(labelled, f.outerHTML.slice(0, 80)).toBeTruthy();
    }
  });
});
