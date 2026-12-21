/* Loads the course and its chunks from the content collections and checks that they fit
   together. Any problem fails the build, so a broken course can not be deployed. */
import { getCollection, getEntry, type CollectionEntry } from "astro:content";
import { repoPath } from "./method.js";

export type Course = Omit<CollectionEntry<"course">["data"], "id">;
export type Chunk = CollectionEntry<"chunks">["data"];

let cached: Promise<{ course: Course; chunks: Chunk[] }> | undefined;

/** Checks that the course and its chunk files fit together, and returns the chunks in
    chunkOrder. Throws with every problem listed. Exported for the unit tests. */
export function checkCourse(course: Course, entries: Pick<CollectionEntry<"chunks">, "id" | "data">[]): Chunk[] {
  const problems: string[] = [];
  const byId = new Map(entries.map((e) => [e.id, e.data]));
  const modules = new Set(course.modules.map((m) => m.id));
  const order = course.chunkOrder;

  const dupes = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);
  for (const id of dupes(order)) problems.push(`chunkOrder lists ${id} more than once`);
  for (const id of dupes(course.modules.map((m) => m.id))) problems.push(`module id ${id} is used more than once`);
  for (const id of dupes(course.gates.map((g) => g.id))) problems.push(`gate id ${id} is used more than once`);

  for (const id of order) if (!byId.has(id)) problems.push(`chunkOrder lists ${id} but src/content/chunks/${id}.json does not exist`);
  for (const e of entries) {
    if (!order.includes(e.id)) problems.push(`src/content/chunks/${e.id}.json is not listed in chunkOrder in course.json`);
    if (e.data.id !== e.id) problems.push(`src/content/chunks/${e.id}.json has id "${e.data.id}", it should match the file name`);
    if (!modules.has(e.data.mod)) problems.push(`chunk ${e.id} refers to unknown module ${e.data.mod}`);
  }
  for (const g of course.gates) if (!byId.has(g.after)) problems.push(`gate ${g.id} comes after unknown chunk ${g.after}`);
  for (const m of course.modules) if (!entries.some((e) => e.data.mod === m.id)) problems.push(`module ${m.id} has no chunks`);

  if (problems.length) throw new Error("Course content has problems:\n- " + problems.join("\n- "));
  return order.map((id) => byId.get(id)!);
}

async function load() {
  const entry = await getEntry("course", "course");
  if (!entry) throw new Error("src/content/course.json did not load");
  const { id: _id, ...course } = entry.data;
  const chunks = checkCourse(course, await getCollection("chunks"));
  return { course, chunks };
}

/** The course and its chunks in chunkOrder, checked. Loaded once per build. */
export function getCourseData() {
  return (cached ??= load());
}

export async function getCourse() {
  return (await getCourseData()).course;
}

/** What the browser needs to know about the course, embedded in every page as JSON (see
    src/layouts/Base.astro) and read by src/scripts/lib/course.js. Chunk bodies stay out:
    they are only on their own pages. */
export async function getCourseIndex() {
  const { course, chunks } = await getCourseData();
  return {
    title: course.title,
    modules: course.modules.map(({ id, label }) => ({ id, label })),
    chunkOrder: course.chunkOrder,
    weeks: course.weeks,
    chunks: chunks.map((c) => ({
      id: c.id, mod: c.mod, title: c.title, objective: c.objective, concepts: c.concepts ?? [], time: c.time,
      approach: c.approach, prereq: c.prereq, quiz: c.quiz, repoCount: c.repo.length, doneCount: c.done.length,
      repoPaths: c.repo.map(repoPath)
    }))
  };
}
