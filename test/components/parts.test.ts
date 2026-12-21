import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import Chrome from "../../src/components/Chrome.astro";
import CodeCard from "../../src/components/CodeCard.astro";
import Icon from "../../src/components/Icon.astro";
import { getCourseData } from "../../src/lib/course";
import { ICONS } from "../../src/lib/method.js";
import { chunkUrl } from "../../src/lib/paths";
import { dom, render } from "../helpers/render";

const { chunks } = await getCourseData();

describe("CodeCard", () => {
  it("shows code as text, never as markup", async () => {
    const doc = dom(await render(CodeCard, { text: '<script>alert(1)</script>\nprint("hi")', lang: "python" }));
    expect(doc.querySelector("script")).toBeNull();
    expect(doc.querySelector("pre")!.textContent).toBe('<script>alert(1)</script>\nprint("hi")');
    expect(doc.querySelector(".code-lang")!.textContent).toBe("python");
  });
  it("labels plain text, or uses the label given", async () => {
    expect(dom(await render(CodeCard, { text: "x" })).querySelector(".code-lang")!.textContent).toBe("text");
    expect(dom(await render(CodeCard, { text: "x", lang: "bash", label: "Run this" })).querySelector(".code-lang")!.textContent).toBe("Run this");
  });
  it("has a copy button with an accessible name", async () => {
    const b = dom(await render(CodeCard, { text: "x" })).querySelector("button.copybtn")!;
    expect(b.getAttribute("aria-label")).toBe("Copy to clipboard");
    expect(b.getAttribute("type")).toBe("button");
  });
});

describe("Icon", () => {
  it("draws the named icon", async () => {
    expect(await render(Icon, { name: "check", class: "x" })).toContain(ICONS.check);
  });
  it("is only ever given names that exist", () => {
    const dirs = ["src/components", "src/layouts", "src/pages", "src/pages/chunks/[id]", "src/scripts", "src/scripts/lib", "src/scripts/pages"];
    const used = new Set<string>();
    for (const dir of dirs) for (const f of readdirSync(dir).filter((x) => /\.(astro|js|ts)$/.test(x))) {
      const src = readFileSync(join(dir, f), "utf8");
      for (const m of src.matchAll(/<Icon name="([^"]+)"/g)) used.add(m[1]);
      for (const m of src.matchAll(/\bicon\("([^"]+)"/g)) used.add(m[1]);
      for (const m of src.matchAll(/\bicon: "([^"]+)"/g)) used.add(m[1]);
      for (const m of src.matchAll(/\["([a-zA-Z]+)", "[^"]+", "[^"]+"\]/g)) if (/^[a-z][a-zA-Z]*$/.test(m[1]) && /^(layers|wrench|target|calendar|clock|sparkles|shield|book|bulb|git|flag)$/.test(m[1])) used.add(m[1]);
    }
    expect(used.size).toBeGreaterThan(20);
    for (const name of used) expect(ICONS, name).toHaveProperty(name);
  });
});

describe("Chrome", () => {
  it("maps every chunk and marks the current one", async () => {
    const doc = dom(await render(Chrome, { page: "chunk", chunk: "2.2" }));
    expect([...doc.querySelectorAll("#sidebar a.side-chunk")].map((a) => a.getAttribute("href"))).toEqual(chunks.map((c) => chunkUrl(c.id)));
    const current = doc.querySelectorAll('#sidebar a.side-chunk[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].getAttribute("href")).toBe(chunkUrl("2.2"));
  });
  it("marks the current page in the navigation", async () => {
    const doc = dom(await render(Chrome, { page: "guide" }));
    const on = [...doc.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent!.trim());
    expect(on.length).toBeGreaterThan(0);
    expect(on.every((t) => /Guide/.test(t))).toBe(true);
  });
});
