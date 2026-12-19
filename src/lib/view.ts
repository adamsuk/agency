/* Small helpers for drawing course content at build time. They match the helpers of the
   same names in src/scripts/lib/course.js, so pages look the same whichever side drew them. */
import { esc } from "./method.js";
import { chunkUrl, url } from "./paths";
import type { Chunk, Course } from "./course";

export function modHue(course: Course, mod: string) {
  const i = course.modules.findIndex((m) => m.id === mod);
  return Math.round((i * 36 + 232) % 360);
}
export const modNum = (label: string) => label.split(".")[0];
export const modName = (label: string) => label.replace(/^\d+\.\s*/, "");

/** "notes/2.2.md: what it holds" becomes the path in code, then the description. */
export function splitTerm(text: string) {
  const m = text.match(/^([^:]{2,80}):\s+(.*)$/);
  return m ? `<code class="path">${esc(m[1])}</code> ${esc(m[2])}` : esc(text);
}

/** Links chunk ids and "Module N" in a chunk's prerequisites text. */
export function linkPrereq(text: string, course: Course, ids: Set<string>) {
  return esc(text)
    .replace(/\b(\d+\.\d+)\b/g, (m) => (ids.has(m) ? `<a href="${esc(chunkUrl(m))}">${m}</a>` : m))
    .replace(/\bModule (\d+)\b/g, (m, n) => {
      const mod = course.modules[Number(n)];
      return mod ? `<a href="${esc(url("index.html#module-" + mod.id))}">${m}</a>` : m;
    });
}

export function neighbours(chunks: Chunk[], id: string) {
  const i = chunks.findIndex((c) => c.id === id);
  return { prev: chunks[i - 1] ?? null, next: chunks[i + 1] ?? null };
}
