import { describe, expect, it } from "vitest";
import { getCourseData } from "../../src/lib/course";
import { chunkUrl, ROOT, url } from "../../src/lib/paths";
import { linkPrereq, modHue, modName, modNum, neighbours, splitTerm } from "../../src/lib/view";

const { course, chunks } = await getCourseData();
const ids = new Set(chunks.map((c) => c.id));

describe("paths", () => {
  it("start every link at the site root", () => {
    expect(ROOT.endsWith("/")).toBe(true);
    expect(url("guide.html")).toBe(ROOT + "guide.html");
    expect(url("/guide.html")).toBe(ROOT + "guide.html");
    expect(url()).toBe(ROOT);
  });
  it("give each chunk its own folder, with an optional step", () => {
    expect(chunkUrl("2.2")).toBe(ROOT + "chunks/2.2/");
    expect(chunkUrl("2.2", "recall")).toBe(ROOT + "chunks/2.2/#recall");
  });
});

describe("splitTerm", () => {
  it("shows the path as code, then the description", () => {
    expect(splitTerm("notes/2.2.md: what it holds")).toBe('<code class="path">notes/2.2.md</code> what it holds');
  });
  it("escapes both parts", () => {
    expect(splitTerm("a<b>.md: x & y")).toBe('<code class="path">a&lt;b&gt;.md</code> x &amp; y');
  });
  it("leaves text without a term alone, escaped", () => {
    expect(splitTerm("Add a row for <0.1>.")).toBe("Add a row for &lt;0.1&gt;.");
    expect(splitTerm("Ratio 1:2")).toBe("Ratio 1:2");
  });
});

describe("linkPrereq", () => {
  it("links chunk ids that exist and modules by number", () => {
    const html = linkPrereq("Chunks 1.1 and 7.9, and Module 2.", course, ids);
    expect(html).toContain(`<a href="${chunkUrl("1.1")}">1.1</a>`);
    expect(html).not.toContain(">7.9</a>");
    expect(html).toContain(`<a href="${url("index.html#module-m2")}">Module 2</a>`);
  });
  it("leaves unknown modules unlinked and escapes the text", () => {
    const html = linkPrereq("Module 42 <b>", course, ids);
    expect(html).toBe("Module 42 &lt;b&gt;");
  });
});

describe("modules", () => {
  it("split labels into number and name", () => {
    expect(modNum("3. Retrieval, tools, MCP")).toBe("3");
    expect(modName("3. Retrieval, tools, MCP")).toBe("Retrieval, tools, MCP");
  });
  it("give every module its own hue", () => {
    const hues = course.modules.map((m) => modHue(course, m.id));
    expect(new Set(hues).size).toBe(hues.length);
  });
  it("find a chunk's neighbours, with none past either end", () => {
    expect(neighbours(chunks, chunks[0].id).prev).toBeNull();
    expect(neighbours(chunks, chunks[1].id).prev?.id).toBe(chunks[0].id);
    expect(neighbours(chunks, chunks.at(-1)!.id).next).toBeNull();
  });
});
