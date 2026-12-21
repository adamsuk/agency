import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadClient } from "../helpers/client";

type Client = Awaited<ReturnType<typeof loadClient>>;
let repo: Client["repo"], store: Client["store"], index: Client["index"];
let fetchMock: ReturnType<typeof vi.fn>;

function reply(status: number, body: unknown = {}, headers: Record<string, string> = {}) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers }));
}
/** GitHub with one public repo, whose default branch and files are given. */
function github(files: string[], { branch = "main", truncated = false } = {}) {
  fetchMock.mockImplementation((url: string) => {
    if (url.endsWith("/repos/scott/agents-learning")) return reply(200, { default_branch: branch });
    if (url.includes("/git/trees/")) return reply(200, { truncated, tree: [{ path: "notes", type: "tree" }, ...files.map((path) => ({ path, type: "blob" }))] });
    return reply(404);
  });
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 21, 12));
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  ({ repo, store, index } = await loadClient({ storage: { "agency-learning-v2": JSON.stringify({ prefs: { repo: "scott/agents-learning" } }) } }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const somePath = () => index.chunks.flatMap((c) => c.repoPaths).find((p) => p && !p.endsWith("/"))!;
const someFolder = () => index.chunks.flatMap((c) => c.repoPaths).find((p) => p && p.endsWith("/"))!;

describe("checkRepo", () => {
  it("does nothing until a repo is linked", async () => {
    store.state.prefs.repo = undefined;
    expect(await repo.checkRepo()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("reads the default branch, then keeps only the paths the course asks about", async () => {
    github([somePath(), "retrieval/2.2.md", "secret/elsewhere.txt"], { branch: "trunk" });
    const c = await repo.checkRepo();
    expect(fetchMock.mock.calls[1][0]).toContain("/git/trees/trunk?recursive=1");
    expect(c).toMatchObject({ repo: "scott/agents-learning", branch: "trunk", total: 3, truncated: false });
    expect(c!.found.sort()).toEqual([somePath(), "retrieval/2.2.md"].sort());
    expect(JSON.stringify(c)).not.toContain("secret");
  });
  it("counts a folder only when a file is inside it", async () => {
    const folder = someFolder();
    github([folder + "main.py"]);
    expect((await repo.checkRepo())!.found).toContain(folder);
    github([folder.slice(0, -1) + "-other/x.py"]);
    expect((await repo.checkRepo(true))!.found).not.toContain(folder);
  });
  it("reuses a check for 10 minutes unless forced", async () => {
    github([]);
    await repo.checkRepo();
    await repo.checkRepo();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date(2026, 11, 21, 12, 11));
    await repo.checkRepo();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await repo.checkRepo(true);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
  it("reports a list GitHub cut short", async () => {
    github([], { truncated: true });
    expect((await repo.checkRepo())!.truncated).toBe(true);
  });
  it.each([
    [404, {}, "notfound"],
    [409, {}, "empty"],
    [403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1798000000" }, "limit"],
    [429, {}, "limit"],
    [403, {}, "refused"],
    [451, {}, "refused"],
    [500, {}, "failed"]
  ])("turns HTTP %i into %o", async (status, headers, error) => {
    fetchMock.mockImplementation(() => reply(status as number, {}, headers as Record<string, string>));
    expect(await repo.checkRepo()).toMatchObject({ error });
  });
  it("turns a network failure into failed", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    expect(await repo.checkRepo()).toMatchObject({ error: "failed" });
  });
  it("waits a minute after an error before asking again", async () => {
    fetchMock.mockImplementation(() => reply(500));
    await repo.checkRepo();
    await repo.checkRepo();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date(2026, 11, 21, 12, 1, 1));
    await repo.checkRepo();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("drops the answer if the repo changed while it was being read", async () => {
    github([]);
    const pending = repo.checkRepo();
    store.state.prefs.repo = "scott/other";
    expect(await pending).toBeNull();
    expect(repo.lastCheck()).toBeNull();
  });
  it("keeps only the newest of two checks", async () => {
    github([]);
    const first = repo.checkRepo(true);
    const second = repo.checkRepo(true);
    expect(await first).toBeNull();
    expect(await second).not.toBeNull();
  });
});

describe("links to GitHub", () => {
  it("fill in a new file's name and text, on the repo's branch", async () => {
    github([], { branch: "dev/x" });
    await repo.checkRepo();
    const { url, filled } = repo.newFileUrl("retrieval/2.2.md", "# 2.2\nA & B?");
    expect(filled).toBe(true);
    expect(url).toBe("https://github.com/scott/agents-learning/new/dev%2Fx?filename=retrieval%2F2.2.md&value=%23%202.2%0AA%20%26%20B%3F");
  });
  it("leave the text out when the link would be too long", () => {
    const { url, filled } = repo.newFileUrl("retrieval/2.2.md", "x".repeat(8000));
    expect(filled).toBe(false);
    expect(url).not.toContain("value=");
  });
  it("open an existing file for editing, each part of the path encoded", () => {
    expect(repo.editFileUrl("notes/a b#.md")).toBe("https://github.com/scott/agents-learning/edit/main/notes/a%20b%23.md");
  });
  it("say what the last check found", () => {
    expect(repo.describe(null)).toBe("Not checked yet.");
    expect(repo.describe({ repo: "scott/agents-learning", found: [], total: 3, branch: "main" })).toBe("Read scott/agents-learning (3 files).");
    expect(repo.describe({ repo: "scott/agents-learning", found: [], total: 3, branch: "dev", truncated: true })).toMatch(/branch dev\)\. It is too big/);
    for (const error of ["notfound", "empty", "limit", "refused", "failed"]) expect(repo.describe({ repo: "scott/agents-learning", error })).not.toBe("");
    store.state.prefs.repo = undefined;
    expect(repo.describe(null)).toBe("");
  });
  it("find a path only in a successful check", () => {
    expect(repo.hasPath({ found: ["notes/1.1.md"] }, "notes/1.1.md")).toBe(true);
    expect(repo.hasPath({ found: ["notes/1.1.md"] }, "notes/1.2.md")).toBe(false);
    expect(repo.hasPath({ error: "failed" }, "notes/1.1.md")).toBe(false);
    expect(repo.hasPath(null, "notes/1.1.md")).toBe(false);
  });
});
