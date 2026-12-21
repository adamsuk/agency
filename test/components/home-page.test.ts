import { describe, expect, it } from "vitest";
import HomePage from "../../src/components/HomePage.astro";
import { getCourseData } from "../../src/lib/course";
import { MILESTONES } from "../../src/lib/method.js";
import { chunkUrl } from "../../src/lib/paths";
import { fmtMins, parseMins } from "../../src/scripts/lib/util.js";
import { LEAKS, dom, render } from "../helpers/render";

const { course, chunks } = await getCourseData();
const html = await render(HomePage, { course, chunks });
const doc = dom(html);

describe("home page", () => {
  it("leads with the course title and a start button for the first chunk", () => {
    expect(doc.querySelector(".hero h1")!.textContent).toBe(course.title);
    expect(doc.querySelector(".hero-cta a.btn-primary")!.getAttribute("href")).toBe(chunkUrl(chunks[0].id));
    expect(doc.querySelector(".cta-band a.btn-primary")!.getAttribute("href")).toBe(chunkUrl(chunks[0].id));
  });
  it("states the real number of modules, chunks, hours and milestones", () => {
    const facts = [...doc.querySelectorAll(".hero-facts li")].map((li) => li.textContent!.replace(/\s+/g, " ").trim());
    const total = chunks.reduce((s, c) => s + parseMins(c.time), 0);
    expect(facts).toContain(`${course.modules.length} modules`);
    expect(facts).toContain(`${chunks.length} chunks`);
    expect(facts).toContain(`${Math.floor(Math.round(total) / 60)}h of focused work`);
    expect(fmtMins(total)).toMatch(new RegExp(`^${Math.floor(Math.round(total) / 60)}h`));
    expect(facts).toContain(`${MILESTONES.length} milestones`);
  });
  it("lists the path: every module, then every chunk in order", () => {
    for (const m of course.modules) expect(doc.getElementById(`module-${m.id}`)).not.toBeNull();
    expect([...doc.querySelectorAll("#contents a.crow")].map((a) => a.getAttribute("href"))).toEqual(chunks.map((c) => chunkUrl(c.id)));
  });
  it("gives one outcome per taught module, each linking to its module", () => {
    const links = [...doc.querySelectorAll(".outcomes a")].map((a) => a.getAttribute("href")!);
    expect(links).toEqual(course.modules.slice(1).map((m) => `#module-${m.id}`));
  });
  it("links each milestone to its chunk", () => {
    expect([...doc.querySelectorAll(".ms-landing a")].map((a) => a.getAttribute("href"))).toEqual(MILESTONES.map((m) => chunkUrl(m.chunk)));
  });
  it("credits every source, opening in a new tab", () => {
    const links = [...doc.querySelectorAll(".sources a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(course.postResources.map((r) => r.href));
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
      expect(a.querySelector(".sr-only")!.textContent).toMatch(/new tab/);
    }
  });
  it("has an anchor for every in-page link", () => {
    for (const a of doc.querySelectorAll('a[href^="#"]')) expect(doc.getElementById(a.getAttribute("href")!.slice(1)), a.getAttribute("href")!).not.toBeNull();
  });
  it("uses headings in order", () => {
    const levels = [...doc.querySelectorAll("h1, h2, h3, h4")].map((h) => Number(h.tagName[1]));
    levels.forEach((l, i) => { if (i) expect(l - levels[i - 1]).toBeLessThanOrEqual(1); });
  });
  it("never shows a missing value or an unknown icon", () => {
    expect(doc.body.textContent).not.toMatch(LEAKS);
    expect(html).not.toMatch(/<svg class="ico[^"]*"[^>]*><\/svg>/);
  });
});
