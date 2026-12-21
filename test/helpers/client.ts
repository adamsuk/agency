/* Loads the browser modules (src/scripts/lib) against a page like the real one: the course
   index embedded as JSON, data-root on <body> and, optionally, saved progress. Each call gives
   fresh modules and a fresh page, so state from one test never leaks into the next.
   The tests run in Node, because the course index comes from Astro's content collections,
   which are server-side only, so the page is a jsdom window put on globalThis. */
import { JSDOM } from "jsdom";
import { vi } from "vitest";
import { getCourseIndex } from "../../src/lib/course";

export type Index = Awaited<ReturnType<typeof getCourseIndex>>;

export async function loadClient(opts: { root?: string; storage?: Record<string, string>; page?: string } = {}) {
  const index = await getCourseIndex();
  const json = JSON.stringify(index).replace(/</g, "\\u003c");
  const { window } = new JSDOM(
    `<!DOCTYPE html><body data-root="${opts.root ?? "/agency/"}" data-page="${opts.page ?? "home"}"><script type="application/json" id="course-data">${json}</script></body>`,
    { url: "https://example.test/agency/" }
  );
  for (const [k, v] of Object.entries(opts.storage ?? {})) window.localStorage.setItem(k, v);
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", window.document);
  vi.stubGlobal("localStorage", window.localStorage);
  vi.resetModules();
  const course = await import("../../src/scripts/lib/course.js");
  const store = await import("../../src/scripts/lib/store.js");
  const repo = await import("../../src/scripts/lib/repo.js");
  return { index, course, store, repo, window };
}
