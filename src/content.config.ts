/* Content collections for the course. The schemas are strict: a missing field, a wrong
   type or an unknown key (usually a typo) fails the build with the file and path.
   Checks that span files, such as chunkOrder matching the chunk files, are in src/lib/course.ts. */
import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

// Checked, never changed: trimming would quietly alter code blocks and indented text.
const text = z.string().refine((s) => s.trim().length > 0, "must not be blank");
const href = z.url({ protocol: /^https?$/, error: "must be a full http or https link" });
const chunkId = z.string().regex(/^\d+\.\d+$/, "chunk ids look like 2.2");
const link = z.strictObject({ title: text, href, note: text.optional() });

const chunks = defineCollection({
  // The file name is the id, so 2.2.json is chunk "2.2". The default id would drop the dot.
  loader: glob({ pattern: "*.json", base: "./src/content/chunks", generateId: ({ entry }) => entry.replace(/\.json$/, "") }),
  schema: z.strictObject({
    id: chunkId,
    mod: z.string().regex(/^m\d+$/),
    title: text,
    objective: text,
    prereq: text,
    time: text,
    approach: text,
    why: text,
    explain: z.array(text).min(1),
    concepts: z.array(text).optional(),
    code: z.array(z.strictObject({ lang: z.enum(["python", "bash", "json", "markdown", "text"]), text })).optional(),
    example: text.optional(),
    repo: z.array(text).min(1),
    commit: text,
    done: z.array(text).min(1),
    quiz: z.array(z.strictObject({ q: text, a: text })).min(1),
    deeper: z.array(link),
    reviewPrompt: text
  })
});

const course = defineCollection({
  // course.json is one object; the loader wants a list of entries, so wrap it as entry "course".
  loader: file("src/content/course.json", { parser: (raw) => [{ id: "course", ...JSON.parse(raw) }] }),
  schema: z.strictObject({
    id: z.literal("course"),
    title: text,
    meta: text,
    modules: z.array(z.strictObject({ id: z.string().regex(/^m\d+$/), label: text, goal: text })).min(1),
    chunkOrder: z.array(chunkId).min(1),
    weeks: z.array(z.tuple([text, text, text])),
    postResources: z.array(z.strictObject({ n: text, title: text, href, by: text })),
    reviewerMd: text,
    gates: z.array(z.strictObject({ id: text, after: chunkId, heading: text, prompt: text })),
    learningSources: z.array(z.strictObject({ title: text, href, date: text }))
  })
});

export const collections = { chunks, course };
