/* End-to-end checks for the learning site in a real browser.
   Run: npm run build && npm test   (needs the playwright package and a Chromium build)
   Serves the built site in dist/ on a free port with a tiny static server. If the site was
   built with BASE_PATH (as CI does for GitHub Pages), set the same BASE_PATH here so it is
   served under that path, exactly as it will be deployed. */
"use strict";

var fs = require("fs");
var path = require("path");
var http = require("http");
var chromium = require("playwright").chromium;

var siteDir = path.join(__dirname, "..", "dist");
var basePath = ("/" + (process.env.BASE_PATH || "").replace(/^\/+|\/+$/g, "") + "/").replace("//", "/");
function ch(id, step) { return basePath + "chunks/" + encodeURIComponent(id) + "/" + (step ? "#" + step : ""); }
if (!fs.existsSync(path.join(siteDir, "index.html"))) { console.error("No build found in dist/. Run npm run build first."); process.exit(1); }
var contentDir = path.join(__dirname, "..", "src", "content");
var course = JSON.parse(fs.readFileSync(path.join(contentDir, "course.json"), "utf8"));
var KEY = "agency-learning-v2";
var OLD_KEY = "agency-learning-progress-v1";
var TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
var passed = 0;

function chunkFile(id) { return JSON.parse(fs.readFileSync(path.join(contentDir, "chunks", id + ".json"), "utf8")); }
function assert(cond, msg) { if (!cond) throw new Error("FAIL: " + msg); passed++; }
function day(offset) { var d = new Date(); d.setDate(d.getDate() + (offset || 0)); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

function serve() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var p = decodeURIComponent(req.url.split("?")[0].split("#")[0]);
      if (p.indexOf(basePath) !== 0) { res.writeHead(404); res.end("not found"); return; }
      p = "/" + p.slice(basePath.length);
      if (p.slice(-1) === "/") p += "index.html";
      var file = path.join(siteDir, path.normalize(p));
      if (file.indexOf(siteDir) !== 0 || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

async function main() {
  var server = await serve();
  var base = "http://127.0.0.1:" + server.address().port + basePath;
  var browser = await chromium.launch();
  var errors = [];

  async function open(url, opts) {
    opts = opts || {};
    var ctx = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 900 } });
    if (opts.storage) {
      await ctx.addInitScript(function (s) {
        if (sessionStorage.getItem("seeded")) return;
        sessionStorage.setItem("seeded", "1");
        Object.keys(s).forEach(function (k) { localStorage.setItem(k, s[k]); });
      }, opts.storage);
    }
    var page = await ctx.newPage();
    page.on("pageerror", function (e) { errors.push(url + ": " + e.message); });
    page.on("console", function (m) { if (m.type() === "error") errors.push(url + ": " + m.text()); });
    page.on("dialog", function (d) { d.accept(); });
    await page.goto(base + url);
    if (!opts.noWait) await page.waitForSelector("body[data-ready=true]");
    return page;
  }
  async function stored(page) { return page.evaluate(function (k) { return JSON.parse(localStorage.getItem(k) || "null"); }, KEY); }
  function seed(state) { var o = {}; o[KEY] = JSON.stringify(Object.assign({ v: 2, chunks: {}, milestones: {}, cards: {}, activity: {}, last: null, startDate: null, prefs: {} }, state)); return o; }

  // Home for a new learner: hero, every module and every chunk in order.
  var home = await open("index.html");
  // The built CSS keeps the standard property, not only the -webkit- one for Safari.
  assert(await home.locator(".topbar").evaluate(function (el) { return getComputedStyle(el).backdropFilter; }) !== "none", "top bar blur survives the CSS build");
  assert(await home.title() === course.title, "home title");
  assert(await home.locator(".hero h1").textContent() === course.title, "hero shows the course title");
  assert(await home.locator("#progressPill").textContent() === "0 of 38 chunks done", "empty progress pill");
  var hrefs = await home.locator("#contents a.crow").evaluateAll(function (as) { return as.map(function (a) { return a.getAttribute("href"); }); });
  assert(hrefs.length === 38, "38 chunk rows, found " + hrefs.length);
  course.chunkOrder.forEach(function (id, i) { assert(hrefs[i] === ch(id), "row order " + id); });
  for (var mi = 0; mi < course.modules.length; mi++) {
    var m = course.modules[mi];
    assert(await home.locator("#module-" + m.id + " .module-goal").textContent() === m.goal, "module goal " + m.id);
  }
  var row22 = await home.locator('a.crow[href="' + ch("2.2") + '"]').textContent();
  var f22 = chunkFile("2.2");
  assert(row22.indexOf(f22.title) !== -1 && row22.indexOf(f22.time) !== -1, "row shows title and time");
  assert(await home.locator("#sidebar a.side-chunk").count() === 38, "sidebar links every chunk");
  assert(await home.locator(".hero-cta a.btn-primary").getAttribute("href") === ch("0.1"), "start button opens 0.1");
  // The first-visit landing explains the course before the path.
  for (var sec of ["#why", "#for", "#outcomes", "#how", "#milestones-intro", "#takes", "#sources", ".cta-band"]) {
    assert(await home.locator(".landing " + sec).isVisible(), "landing section " + sec);
  }
  var outcomeLinks = await home.locator(".outcomes a").evaluateAll(function (as) { return as.map(function (a) { return a.getAttribute("href"); }); });
  assert(outcomeLinks.length === course.modules.length - 1, "one outcome per taught module");
  outcomeLinks.forEach(function (h, i) { assert(h === "#module-" + course.modules[i + 1].id, "outcome links to its module"); });
  for (var oh of outcomeLinks) assert(await home.locator(oh).count() === 1, "outcome target exists " + oh);
  assert(await home.locator(".sources a").count() === course.postResources.length, "landing credits every source");
  assert(await home.locator('.sources a:not([target="_blank"][rel~="noopener"])').count() === 0, "source links open in a new tab safely");
  assert(await home.locator(".sources a .sr-only").count() === course.postResources.length, "source links say they open a new tab");
  assert(await home.locator(".ms-landing a").count() === 3, "three milestones on the landing");
  assert(await home.locator(".cta-band a.btn-primary").getAttribute("href") === ch("0.1"), "closing call to action opens 0.1");
  await home.setViewportSize({ width: 390, height: 844 });
  assert(await home.evaluate(function () { return document.documentElement.scrollWidth <= document.documentElement.clientWidth; }), "landing has no sideways scroll on a phone");
  await home.setViewportSize({ width: 1400, height: 900 });

  // Legacy links still land somewhere sensible.
  var legacy = await open("index.html#chunk-3.2", { noWait: true });
  await legacy.waitForURL(/chunks\/3\.2\/$/);
  assert(true, "old #chunk- link redirects");
  var bare = await open("index.html#2.2", { noWait: true });
  await bare.waitForURL(/chunks\/2\.2\/$/);
  var oldSection = await open("index.html#schedule", { noWait: true });
  await oldSection.waitForURL(/guide\.html#schedule/);
  assert(true, "old section link moves to the guide");

  // Old chunk.html?id= links move to the chunk's own page, keeping the step.
  var oldChunk = await open("chunk.html?id=2.2#recall", { noWait: true });
  await oldChunk.waitForURL(/chunks\/2\.2\/#recall$/);
  assert(true, "old chunk link moves to its own page");
  var oddLink = await open("chunk.html?ref=?id=2.2&id=3.1#check", { noWait: true });
  await oddLink.waitForURL(/chunks\/3\.1\/#check$/);
  assert(true, "old chunk link reads the real id parameter");

  // The home page, course map, chunk and guide pages are built ahead of time, so they read without JavaScript.
  var noJs = await browser.newContext({ javaScriptEnabled: false });
  var nj = await noJs.newPage();
  await nj.goto(base + "index.html");
  assert(await nj.locator(".hero h1").textContent() === course.title, "home hero without JavaScript");
  assert(await nj.locator("#contents a.crow").count() === 38, "learning path without JavaScript");
  assert(await nj.locator("#contents .gate-row").count() === course.gates.length, "gates on the path without JavaScript");
  assert(await nj.locator("#sidebar a.side-chunk").count() === 38, "course map without JavaScript");
  await nj.goto(base + "chunks/2.2/");
  assert(await nj.locator("h1").textContent() === f22.title, "chunk readable without JavaScript");
  assert(await nj.locator('#sidebar details[data-side-mod="' + f22.mod + '"][open] a.side-chunk.active[aria-current=page]').count() === 1, "course map opens at the current chunk");
  assert(await nj.locator(".qcard").count() === f22.quiz.length, "recall questions built");
  assert(await nj.locator("pre.astro-code").count() >= 1, "code built and highlighted");
  assert(await nj.locator("a[rel=next]").getAttribute("href") === ch("2.3"), "pager built");
  await nj.goto(base + "guide.html");
  assert(await nj.locator("#how-this-teaches .approach").count() === 8, "guide readable without JavaScript");
  assert((await nj.locator("#reviewer figure.code").nth(1).textContent()).indexOf("REVIEWER") !== -1, "REVIEWER.md built");
  await noJs.close();

  // Chunk page: title, steps, prerequisites, pager.
  var c = await open("chunks/2.2/");
  assert(await c.title() === "2.2 " + f22.title + " | " + course.title, "chunk title");
  assert((await c.locator("article.chunk").count()) === 1, "one article");
  assert((await c.locator("section.step").count()) === 5, "five steps");
  assert((await c.locator(".chunk-hero h1").textContent()) === f22.title, "chunk heading");
  assert((await c.locator(".prereq a[href='" + ch("2.1") + "']").count()) >= 1, "prerequisite linked");
  assert((await c.locator(".prereq.is-warn").count()) === 1, "prerequisite not done warns");
  assert((await c.locator("a[rel=prev]").getAttribute("href")) === ch("2.1"), "previous link");
  assert((await c.locator("a[rel=next]").getAttribute("href")) === ch("2.3"), "next link");
  assert((await c.locator("#sidebar a.side-chunk.active").getAttribute("href")) === ch("2.2"), "sidebar highlights current chunk");
  var st = await stored(c);
  assert(st.last === "2.2" && st.chunks["2.2"].s === "active", "opening a chunk marks it in progress");

  // Recall: reveal nudges first, then grading saves.
  var q0 = c.locator('.qcard[data-q="0"]');
  await q0.locator('[data-action="reveal"]').click();
  assert(!(await q0.evaluate(function (e) { return e.classList.contains("is-revealed"); })), "empty answer nudges before reveal");
  assert((await q0.locator(".qhint").textContent()).indexOf("Give it a go first") === 0, "nudge text");
  await q0.locator("textarea").fill("It might edit the wrong place");
  await q0.locator('[data-action="reveal"]').click();
  assert(await q0.evaluate(function (e) { return e.classList.contains("is-revealed"); }), "reveal after answering");
  await q0.locator('[data-grade="partly"]').click();
  for (var qi = 1; qi < f22.quiz.length; qi++) {
    var qc = c.locator('.qcard[data-q="' + qi + '"]');
    await qc.locator("textarea").fill("answer " + qi);
    await qc.locator('[data-action="reveal"]').click();
    await qc.locator('[data-grade="got"]').click();
  }
  st = await stored(c);
  assert(st.chunks["2.2"].grade[0] === "partly" && st.chunks["2.2"].ans[0] === "It might edit the wrong place", "answers and grades saved");
  assert(await c.locator('.stepper-h [data-stp="recall"].is-done').count() === 1, "recall step ticks");

  // Build, check, review checkboxes.
  for (var ri = 0; ri < f22.repo.length; ri++) await c.locator('[data-check="repo:' + ri + '"]').check({ force: true });
  for (var di = 0; di < f22.done.length; di++) await c.locator('[data-check="dod:' + di + '"]').check({ force: true });
  await c.locator('[data-check="reviewed"]').check({ force: true });
  assert(await c.locator('.stepper-h [data-stp="build"].is-done').count() === 1, "build step ticks");
  assert(await c.locator('.stepper-h [data-stp="check"].is-done').count() === 1, "check step ticks");
  assert(await c.locator('.stepper-h [data-stp="review"].is-done').count() === 1, "review step ticks");

  // Complete the chunk.
  await c.locator("#completeBtn").click();
  await c.waitForSelector(".finish-card.is-done");
  st = await stored(c);
  assert(st.chunks["2.2"].s === "done", "chunk saved as done");
  assert(Object.keys(st.cards).filter(function (k) { return k.indexOf("2.2:") === 0; }).length === f22.quiz.length, "recall cards created");
  assert(st.cards["2.2:0"].due === day(1), "first review due tomorrow");
  assert(st.activity[day()] > 0, "activity logged today");
  assert(await c.locator("#progressPill").textContent() === "1 of 38 chunks done", "pill updates");
  assert(await c.locator('#sidebar a.side-chunk[href="' + ch("2.2") + '"].is-done').count() === 1, "sidebar shows done");
  assert((await c.locator(".finish-card a.btn-primary").getAttribute("href")) === ch("2.3"), "up next link");
  await c.locator('[data-action="uncomplete"]').click();
  st = await stored(c);
  assert(st.chunks["2.2"].s === "active", "mark as not done");

  // First and last chunk pagers, unknown chunk.
  var first = await open("chunks/0.1/");
  assert(await first.locator("a[rel=prev]").count() === 0 && (await first.locator("a[rel=next]").getAttribute("href")) === ch("1.1"), "first chunk pager");
  var last = await open("chunks/9.5/");
  assert(await last.locator("a[rel=next]").count() === 0, "last chunk has no next");
  var missing = await open("chunk.html?id=nope");
  assert((await missing.locator("main").textContent()).indexOf("Chunk not found") !== -1, "unknown chunk message");
  assert((await missing.locator("main a.btn").getAttribute("href")) === basePath + "index.html", "unknown chunk links home");

  // Keyboard: arrow to the next chunk.
  var kb = await open("chunks/3.1/");
  await kb.keyboard.press("ArrowRight");
  await kb.waitForURL(/chunks\/3\.2\/$/);
  assert(true, "right arrow opens the next chunk");

  // Old progress format migrates.
  var oldStore = {}; oldStore[OLD_KEY] = JSON.stringify({ "chunk-1.1": true, "chunk-9.5": true, "milestone-1": true });
  var mig = await open("index.html", { storage: oldStore });
  assert(await mig.locator("#progressPill").textContent() === "2 of 38 chunks done", "v1 progress migrates");
  assert(await mig.locator('a.crow[href="' + ch("1.1") + '"] .tick').textContent() === "\u2713", "migrated tick");
  assert(await mig.locator('a.crow[href="' + ch("0.1") + '"] .tick').textContent() === "", "no tick on untouched chunk");
  st = await stored(mig);
  assert(st.milestones["milestone-1"], "migrated milestone");
  assert(st.cards["1.1:0"], "migrated chunks get review cards");
  assert(await mig.locator("#resumeCard").count() === 1, "returning learner sees a resume card");

  // Review session.
  var due = {}; due["1.1:0"] = { box: 0, due: day(-1) }; due["1.2:0"] = { box: 1, due: day() }; due["2.1:0"] = { box: 0, due: day(5) };
  var rv = await open("review.html", { storage: seed({ chunks: { "1.1": { s: "active" }, "1.2": { s: "active" }, "2.1": { s: "active" } }, cards: due }) });
  assert((await rv.locator("[data-due-badge]").first().textContent()) === "2", "due badge counts due cards, got " + (await rv.locator("[data-due-badge]").first().textContent()) + " " + JSON.stringify((await stored(rv)).cards));
  await rv.locator('[data-action="start-review"]').click();
  await rv.locator("#ans-r").fill("guess");
  await rv.keyboard.press("Escape");
  await rv.locator('[data-action="review-reveal"]').click();
  await rv.locator('[data-action="review-grade"][data-grade="got"]').click();
  await rv.locator('[data-action="review-reveal"]').click();
  await rv.locator('[data-action="review-grade"][data-grade="missed"]').click();
  await rv.waitForSelector(".stage-done");
  st = await stored(rv);
  var boxes = [st.cards["1.1:0"], st.cards["1.2:0"]];
  assert(boxes.some(function (b) { return b.box === 0 && b.due === day(1); }), "missed card due tomorrow");
  assert(boxes.some(function (b) { return b.box >= 1 && b.due > day(1); }), "nailed card moves out");
  assert(st.cards["2.1:0"].due === day(5), "future card untouched");
  assert(await rv.locator("[data-due-badge]").first().isHidden(), "badge clears after review");

  // Progress page: milestones, start date, reset.
  var pg = await open("progress.html", { storage: seed({ chunks: { "1.1": { s: "done", done: day() } } }) });
  assert((await pg.locator("#progressText").textContent()) === "1 of 38 chunks done", "progress text");
  await pg.locator('[data-check="milestone:milestone-2"]').check({ force: true });
  st = await stored(pg);
  assert(st.milestones["milestone-2"], "milestone saved");
  await pg.locator("#startDate").fill(day(-8));
  await pg.locator('#plan button[type="submit"]').click();
  st = await stored(pg);
  assert(st.startDate === day(-8), "start date saved");
  assert(await pg.locator(".plan-week.is-current").count() === 1, "current week highlighted");
  await pg.locator("#resetProgress").click();
  st = await stored(pg);
  assert(Object.keys(st.chunks).length === 0 && !st.startDate, "reset clears progress");
  assert(await pg.locator("#progressPill").textContent() === "0 of 38 chunks done", "pill after reset");

  // Guide keeps every reference section.
  var g = await open("guide.html");
  var ids = ["how-this-works", "reviewer", "how-this-teaches", "learning-repo", "schedule", "post-resources", "learning-sources"];
  for (var gi = 0; gi < ids.length; gi++) assert(await g.locator("#" + ids[gi]).count() === 1, "guide section " + ids[gi]);
  assert((await g.locator("#post-resources a").count()) === course.postResources.length, "every post resource");
  assert((await g.locator("#reviewer").textContent()).indexOf("Reviewer instructions") !== -1, "REVIEWER.md shown");

  // Command palette search and theme toggle.
  var pal = await open("index.html");
  await pal.keyboard.press("/");
  await pal.keyboard.type("bm25");
  var firstHit = await pal.locator(".pal-item").first().textContent();
  assert(firstHit.indexOf("4.2") === 0, "palette finds BM25 chunk, got " + firstHit);
  await pal.keyboard.press("Enter");
  await pal.waitForURL(/chunks\/4\.2\/$/);
  var th = await open("index.html");
  await th.locator("#themeBtn").click();
  assert(await th.evaluate(function () { return document.documentElement.getAttribute("data-theme"); }) === "light", "theme toggles to light");
  await th.locator("#themeBtn").click();
  await th.reload(); await th.waitForSelector("body[data-ready=true]");
  assert(await th.evaluate(function () { return document.documentElement.getAttribute("data-theme"); }) === "dark", "theme persists");

  // Mobile: menu drawer and tab bar.
  var mob = await open("chunks/1.2/", { viewport: { width: 390, height: 800 } });
  assert(await mob.locator(".tabbar").isVisible(), "tab bar on phones");
  await mob.locator("#menuBtn").click();
  assert(await mob.locator("#sidebar.open").count() === 1 && (await mob.locator("#menuBtn").getAttribute("aria-expanded")) === "true", "menu opens");
  await mob.locator("#backdrop").click({ position: { x: 380, y: 400 } });
  assert(await mob.locator("#sidebar.open").count() === 0, "backdrop closes menu");
  var overflow = await mob.evaluate(function () { return document.documentElement.scrollWidth - window.innerWidth; });
  assert(overflow <= 0, "no horizontal scroll on phones, overflow " + overflow);

  // Regressions from review.
  // Importing a file that is not a progress export leaves progress alone.
  var imp = await open("progress.html", { storage: seed({ chunks: { "1.1": { s: "done", done: day() } } }) });
  await imp.locator("#importFile").setInputFiles({ name: "course.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(course)) });
  await imp.waitForSelector(".toast-err");
  st = await stored(imp);
  assert(st.chunks["1.1"].s === "done", "bad import keeps progress");
  // Imported values can not inject markup.
  var evil = { v: 2, chunks: { "2.2": { s: "active", grade: { 0: 'x" onmouseover="window.__pwned=1' } } }, milestones: {}, cards: {}, activity: {}, prefs: {} };
  evil.activity[day()] = '"><img id="pwn" src=x onerror="window.__pwned=1">';
  await imp.locator("#importFile").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(evil)) });
  await imp.waitForFunction(function () { return JSON.parse(localStorage.getItem("agency-learning-v2")).chunks["2.2"]; });
  st = await stored(imp);
  assert(!st.chunks["2.2"].grade[0] && !st.activity[day()], "import drops bad grade and activity values");
  await imp.goto(base + "chunks/2.2/"); await imp.waitForSelector("body[data-ready=true]");
  assert(await imp.locator("[onmouseover], #pwn").count() === 0, "no injected attributes");
  await imp.goto(base + "progress.html"); await imp.waitForSelector("body[data-ready=true]");
  assert(await imp.locator("#pwn").count() === 0 && !(await imp.evaluate(function () { return window.__pwned; })), "no injected elements");

  // A second tab's progress is not overwritten by an older tab.
  var tabCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  var tabA = await tabCtx.newPage(), tabB = await tabCtx.newPage();
  await tabA.goto(base + "chunks/3.1/"); await tabA.waitForSelector("body[data-ready=true]");
  await tabB.goto(base + "chunks/3.2/"); await tabB.waitForSelector("body[data-ready=true]");
  await tabB.locator("#completeBtn").click();
  await tabB.waitForSelector(".finish-card.is-done");
  await tabA.waitForFunction(function () { return document.getElementById("progressPill").textContent === "1 of 38 chunks done"; });
  await tabA.locator('[data-check="dod:0"]').check({ force: true });
  st = await stored(tabA);
  assert(st.chunks["3.2"].s === "done" && st.chunks["3.1"].dod[0], "both tabs' progress kept");
  await tabCtx.close();

  // Bash highlighting works without lookbehind, which older Safari rejects.
  var bundles = fs.readdirSync(path.join(siteDir, "_astro")).filter(function (f) { return f.endsWith(".js"); });
  assert(bundles.length > 0, "built script found");
  bundles.forEach(function (f) { assert(fs.readFileSync(path.join(siteDir, "_astro", f), "utf8").indexOf("(?<") === -1, "no regex lookbehind in " + f); });
  var hl = await open("chunks/2.2/");
  var tok = hl.locator("#build pre.astro-code span[style*='--shiki-light']", { hasText: "git" }).first();
  assert(await tok.count() === 1, "bash commands highlighted");
  assert(await tok.evaluate(function (el) { return getComputedStyle(el).color; }) !== await hl.locator("#build pre.astro-code").evaluate(function (el) { return getComputedStyle(el).color; }), "highlight colour applied");
  // Arrow keys inside a code block do not change page.
  await hl.locator("#build pre").focus();
  await hl.keyboard.press("ArrowRight");
  await hl.waitForTimeout(300);
  assert(hl.url().indexOf("chunks/2.2/") !== -1, "arrow in code block stays on the chunk");

  // After week 12, unfinished chunks count as behind and no week is current.
  var late = await open("index.html", { storage: seed({ startDate: day(-100), chunks: { "0.1": { s: "done", done: day(-90) } } }) });
  assert(await late.locator(".week-card .pill-warn").count() === 1, "past the plan shows behind");
  await late.goto(base + "progress.html"); await late.waitForSelector("body[data-ready=true]");
  assert(await late.locator(".plan-week.is-current").count() === 0, "no current week after the plan");

  // Focus mode does not break the phone menu.
  var fm = await open("chunks/1.2/", { viewport: { width: 390, height: 800 }, storage: seed({ prefs: { focus: true } }) });
  await fm.locator("#menuBtn").click();
  await fm.waitForTimeout(400);
  assert(await fm.locator("#sidebar").isVisible() && (await fm.locator("#sidebar").boundingBox()).x >= 0, "menu opens in focus mode on phones");

  // Saved progress comes back on a built chunk page after a reload.
  var saved = await open("chunks/3.1/", { storage: seed({ prefs: { focus: true }, chunks: { "3.1": { s: "active", ans: { 0: "my <b>answer</b> & more" }, rev: { 2: 1 }, grade: { 1: "partly" }, repo: { 0: true, 2: true }, dod: { 1: true }, reviewed: true } } }) });
  assert(await saved.inputValue("#ans-0") === "my <b>answer</b> & more", "saved answer shown");
  assert(await saved.locator('.qcard[data-q="1"]').getAttribute("class") === "qcard is-revealed is-graded grade-partly", "graded card shown");
  assert(await saved.locator('.qcard[data-q="1"] .gbtn.g-partly').getAttribute("aria-pressed") === "true", "grade button pressed");
  assert(await saved.locator('.qcard[data-q="2"]').getAttribute("class") === "qcard is-revealed", "revealed card shown");
  assert(await saved.locator('.qcard[data-q="0"]').getAttribute("class") === "qcard", "unrevealed card stays hidden");
  var ticks = await saved.locator("input[data-check]").evaluateAll(function (bs) { return bs.filter(function (b) { return b.checked; }).map(function (b) { return b.getAttribute("data-check"); }); });
  assert(ticks.join(",") === "repo:0,repo:2,dod:1,reviewed", "saved ticks shown: " + ticks.join(","));
  assert(await saved.evaluate(function () { return document.body.classList.contains("focus-mode"); }), "focus mode restored");
  assert(await saved.locator(".prereq.is-warn [data-prereq-status]").textContent() !== "", "prerequisite warning shown");
  assert(await saved.locator("#statusChip").textContent() !== "", "status chip filled");
  await saved.context().close();

  // Answers typed and boxes ticked before the script runs are kept and saved.
  var slowCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  var release;
  var gate = new Promise(function (r) { release = r; });
  await slowCtx.route("**/_astro/*.js", function (route) { gate.then(function () { route.continue(); }); });
  await slowCtx.addInitScript(function (v) { localStorage.setItem("agency-learning-v2", v); }, seed({ chunks: { "2.2": { s: "active", ans: { 1: "old answer" }, dod: { 0: true } } } })[KEY]);
  var slow = await slowCtx.newPage();
  slow.on("pageerror", function (e) { errors.push("slow: " + e.message); });
  // The script is held back, so DOMContentLoaded waits for it: wait for the built field instead.
  await slow.goto(base + "chunks/2.2/", { waitUntil: "commit" });
  await slow.waitForSelector("#ans-0");
  await slow.fill("#ans-0", "typed early");
  // Before the script runs saved values are not shown yet, so an edit can end on the built value.
  await slow.fill("#ans-1", "x"); await slow.fill("#ans-1", "");
  await slow.check('input[data-check="dod:0"]'); await slow.uncheck('input[data-check="dod:0"]');
  await slow.check('input[data-check="repo:0"]');
  release();
  await slow.waitForSelector("body[data-ready=true]");
  assert(await slow.inputValue("#ans-0") === "typed early", "early answer kept");
  assert(await slow.isChecked('input[data-check="repo:0"]'), "early tick kept");
  var slowState = await stored(slow);
  assert(slowState.chunks["2.2"].ans["0"] === "typed early" && slowState.chunks["2.2"].repo["0"] === true, "early edits saved");
  assert(await slow.inputValue("#ans-1") === "" && slowState.chunks["2.2"].ans["1"] === "", "answer cleared early stays cleared");
  assert(!(await slow.isChecked('input[data-check="dod:0"]')) && !slowState.chunks["2.2"].dod["0"], "tick removed early stays removed");
  await slowCtx.close();

  // Back to a chunk after a reset shows what is saved, not the values the browser remembers.
  var backCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  var back = await backCtx.newPage();
  back.on("dialog", function (d) { d.accept(); });
  await back.goto(base + "chunks/3.1/"); await back.waitForSelector("body[data-ready=true]");
  await back.fill("#ans-0", "typed");
  await back.locator('[data-check="repo:0"]').check({ force: true });
  await back.waitForTimeout(400);
  await back.goto(base + "progress.html"); await back.waitForSelector("body[data-ready=true]");
  await back.locator("#resetProgress").click();
  await back.goBack(); await back.waitForSelector("body[data-ready=true]");
  await back.waitForTimeout(300);
  assert(await back.inputValue("#ans-0") === "", "answer not restored over a reset");
  assert(!(await back.isChecked('[data-check="repo:0"]')), "tick not restored over a reset");
  var backState = await stored(back);
  assert(!backState.chunks["3.1"].ans && !backState.chunks["3.1"].repo, "reset stays reset after Back");
  await backCtx.close();

  // A returning learner does not see the first-visit hero while the script loads.
  var heroCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await heroCtx.addInitScript(function (s) { localStorage.setItem("agency-learning-v2", s); }, seed({ chunks: { "0.1": { s: "done", done: day(-1) } } })[KEY]);
  var heroGate, heroHeld = new Promise(function (r) { heroGate = r; });
  await heroCtx.route("**/_astro/*.js", function (route) { heroHeld.then(function () { route.continue(); }); });
  var hp = await heroCtx.newPage();
  await hp.goto(base + "index.html", { waitUntil: "commit" });
  await hp.waitForSelector("#contents", { state: "attached" });
  assert(await hp.locator("[data-hero] .hero").evaluate(function (el) { return getComputedStyle(el).visibility; }) === "hidden", "hero hidden for a returning learner before the script runs");
  var heroVis = await hp.locator("[data-hero] > *").evaluateAll(function (els) { return els.map(function (el) { return getComputedStyle(el).visibility; }); });
  assert(heroVis.length > 8 && heroVis.every(function (v) { return v === "hidden"; }), "every landing section hidden for a returning learner before the script runs");
  heroGate();
  await hp.waitForSelector("body[data-ready=true]");
  assert(await hp.locator(".welcome").count() === 1 && !(await hp.locator("[data-hero]").isVisible()), "dashboard shown once the script runs");
  await heroCtx.close();

  // If the script never loads, a returning learner gets the whole landing back after a few seconds.
  var deadCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await deadCtx.addInitScript(function (s) { localStorage.setItem("agency-learning-v2", s); }, seed({ chunks: { "0.1": { s: "done", done: day(-1) } } })[KEY]);
  await deadCtx.route("**/_astro/*.js", function (route) { route.abort(); });
  var dp = await deadCtx.newPage();
  await dp.goto(base + "index.html");
  await dp.waitForFunction(function () { return getComputedStyle(document.querySelector("[data-hero] #why")).visibility === "visible"; }, null, { timeout: 6000 });
  assert(await dp.locator("[data-hero] .cta-band").isVisible(), "landing comes back if the script never loads");
  await deadCtx.close();

  // If the script fails to load, the built pages stay readable.
  var failCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await failCtx.route("**/_astro/*.js", function (route) { route.fulfill({ status: 503, body: "down" }); });
  var fail = await failCtx.newPage();
  await fail.goto(base + "chunks/2.2/");
  assert(await fail.locator("article.chunk section.step").count() === 5, "chunk content kept when the script fails");
  await fail.goto(base + "index.html");
  assert(await fail.locator("#contents a.crow").count() === 38, "home path kept when the script fails");
  await fail.goto(base + "review.html");
  await fail.waitForSelector(".load-slow", { state: "visible", timeout: 12000 });
  assert(true, "review page explains when the script does not load");
  await failCtx.close();

  // The course index is embedded in each page, so nothing else is fetched for it.
  var embedded = fs.readFileSync(path.join(siteDir, "index.html"), "utf8").match(/<script type="application\/json" id="course-data">([^<]*)<\/script>/);
  assert(embedded && JSON.parse(embedded[1]).chunkOrder.join() === course.chunkOrder.join(), "course index embedded and complete");
  assert(!fs.existsSync(path.join(siteDir, "data")), "no data files built");
  var reqCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  var requested = [];
  reqCtx.on("request", function (r) { requested.push(r.url()); });
  var rp = await reqCtx.newPage();
  for (var u of ["index.html", "chunks/2.2/", "review.html", "progress.html", "guide.html"]) { await rp.goto(base + u); await rp.waitForSelector("body[data-ready=true]"); }
  var extra = requested.filter(function (u) { return !/\.(html|js|css|svg)$|\/$/.test(u.split(/[?#]/)[0]); });
  assert(extra.length === 0, "only pages, scripts, styles and icons requested: " + extra.join(", "));
  await reqCtx.close();

  // The learner's repo: Build items are read from its file list, and recall answers open on GitHub to commit.
  var idx = JSON.parse(embedded[1]);
  var paths = function (id) { return idx.chunks.filter(function (x) { return x.id === id; })[0].repoPaths; };
  assert(paths("2.1").join() === "exercises/2.1-loop/agent.py,notes/2.1-loop.md,retrieval/2.1.md", "repo paths read from Build items");
  assert(paths("1.3").join() === "reviews/1.3-foundations-1d.md,", "shared files are not checked");
  assert(paths("4.1").every(function (p) { return p === null; }), "milestone repo items are not checked");
  assert(paths("7.4")[2] === "notes/7.4-harbor.md", "agents-learning items in milestone chunks are checked");
  var ghCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  var apiCalls = [];
  var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "x-ratelimit-remaining, x-ratelimit-reset" };
  var junk = [];
  for (var jn = 0; jn < 3000; jn++) junk.push({ path: "exercises/2.1-loop/node_modules/pkg" + jn + "/index.js", type: "blob" });
  var TREES = {
    "tester/agents-learning": { branch: "main", tree: [{ path: "notes", type: "tree" }, { path: "notes/2.1-loop.md", type: "blob" }, { path: "exercises/2.1-loop/agent.py", type: "blob" }, { path: "exercises/2.2-faded", type: "tree" }, { path: "exercises/2.2-faded/run.py", type: "blob" }].concat(junk) },
    "tester/old-notes": { branch: "master", truncated: true, tree: [{ path: "notes/3.1-retrieval.md", type: "blob" }] }
  };
  await ghCtx.route("https://api.github.com/**", function (route) {
    var u = new URL(route.request().url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/git\/trees\/(.+))?$/);
    apiCalls.push(u.pathname);
    var json = function (status, body, extra) { return route.fulfill({ status: status, contentType: "application/json", headers: Object.assign({}, CORS, extra || {}), body: JSON.stringify(body) }); };
    if (m && m[1] === "tester/limited") return json(403, { message: "rate limit" }, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 1800) });
    var t = m && TREES[m[1]];
    if (!t) return json(404, {});
    if (!m[2]) return json(200, { default_branch: t.branch });
    if (decodeURIComponent(m[3]) !== t.branch) return json(404, {});
    return json(200, { tree: t.tree, truncated: !!t.truncated });
  });
  await ghCtx.addInitScript(function () { window.__opened = []; window.open = function (u) { window.__opened.push(u); return {}; }; });
  var gh = await ghCtx.newPage();
  gh.on("pageerror", function (e) { errors.push("gh: " + e.message); });
  gh.on("dialog", function (d) { d.accept(); });
  async function linkRepo(v) {
    await gh.goto(base + "progress.html"); await gh.waitForSelector("body[data-ready=true]");
    await gh.fill("#repoName", v);
    await gh.locator('form[data-form="repo"] button[type=submit]').click();
  }
  async function chunkPage(id) {
    await gh.goto(base + "chunks/" + id + "/"); await gh.waitForSelector("body[data-ready=true]");
    await gh.waitForSelector("[data-repo-status][data-checked]", { state: "attached" });
  }
  await gh.goto(base + "chunks/2.1/"); await gh.waitForSelector("body[data-ready=true]");
  assert((await gh.locator("[data-repo-text] a").getAttribute("href")) === basePath + "progress.html#repo", "chunk page points to the repo setting");
  assert(apiCalls.length === 0, "no GitHub calls without a linked repo");
  await linkRepo("tester/..");
  assert(!(await stored(gh)).prefs.repo, "a repo name of dots is rejected");
  await linkRepo("https://github.com/tester");
  await gh.waitForFunction(function () { var el = document.querySelector("[data-repo-status]"); return el && /^Read/.test(el.textContent); });
  assert((await stored(gh)).prefs.repo === "tester/agents-learning", "username alone links username/agents-learning");
  assert((await gh.locator("[data-repo-status]").textContent()) === "Read tester/agents-learning (3003 files).", "progress page shows what was read");
  assert((await gh.locator("[data-repo-status]").getAttribute("role")) === "status", "repo status is announced");
  var cacheLen = await gh.evaluate(function () { return (localStorage.getItem("agency-repo-files") || "").length; });
  assert(cacheLen > 0 && cacheLen < 1000, "only the files the course asks about are kept, " + cacheLen + " characters");
  await chunkPage("2.1");
  assert(await gh.locator(".check.is-found").count() === 2, "found files marked");
  assert(await gh.isChecked('[data-check="repo:0"]') && await gh.isChecked('[data-check="repo:1"]') && !(await gh.isChecked('[data-check="repo:2"]')), "found files ticked, missing one not");
  var ghState = await stored(gh);
  assert(ghState.chunks["2.1"].repo[0] && ghState.chunks["2.1"].repo[1] && !ghState.chunks["2.1"].repo[2], "found files saved as ticked");
  assert((await gh.locator("[data-repo-text]").textContent()).indexOf("2 of 3 files for this chunk") !== -1, "chunk status counts its files");
  assert(apiCalls.length === 2, "file list reused within 10 minutes, calls: " + apiCalls.length);
  // A learner's untick is kept, even though the file is still there.
  await gh.locator('[data-check="repo:0"]').uncheck({ force: true });
  await chunkPage("2.1");
  assert(!(await gh.isChecked('[data-check="repo:0"]')) && await gh.locator(".check.is-found").count() === 2, "untick kept after reload");
  // Check again keeps keyboard focus on the button.
  await gh.locator('[data-repo-status] [data-action="repo-check"]').focus();
  await gh.keyboard.press("Enter");
  await gh.waitForSelector("[data-repo-status][data-checked]", { state: "attached" });
  assert(await gh.evaluate(function () { return document.activeElement && document.activeElement.getAttribute("data-action"); }) === "repo-check", "focus stays on Check again");
  // Commit: a new file the first time, the existing file after that.
  await gh.fill("#ans-0", "loop & <tools>");
  await gh.locator('[data-action="commit-answers"]').click();
  var opened = await gh.evaluate(function () { return window.__opened; });
  assert(opened.length === 1 && opened[0].indexOf("https://github.com/tester/agents-learning/new/main?filename=retrieval%2F2.1.md&value=") === 0, "commit opens a new file on GitHub: " + opened[0]);
  assert(decodeURIComponent(opened[0].split("&value=")[1]).indexOf("loop & <tools>") !== -1, "answers filled in the new file");
  await gh.locator('[data-action="commit-answers"]').click();
  opened = await gh.evaluate(function () { return window.__opened; });
  assert(opened[1] === "https://github.com/tester/agents-learning/edit/main/retrieval/2.1.md", "second commit edits the file: " + opened[1]);
  assert((await gh.locator(".toast").last().textContent()).indexOf("git pull") !== -1, "commit reminds to pull");
  // Answers too long for a link: only the file name is filled in.
  await gh.goto(base + "chunks/2.2/"); await gh.waitForSelector("body[data-ready=true]");
  await gh.fill("#ans-0", "x".repeat(8000));
  await gh.locator('[data-action="commit-answers"]').click();
  opened = await gh.evaluate(function () { return window.__opened; });
  assert(opened[0] === "https://github.com/tester/agents-learning/new/main?filename=retrieval%2F2.2.md", "long answers open an empty new file: " + opened[0]);
  await chunkPage("2.2");
  assert(await gh.isChecked('[data-check="repo:0"]'), "a folder counts when it has files");
  // Malformed saved records from an import are dropped, so the check still runs.
  await gh.evaluate(function () { var st = JSON.parse(localStorage.getItem("agency-learning-v2")); st.chunks["2.3"] = { s: "active", found: "x", opened: 1 }; localStorage.setItem("agency-learning-v2", JSON.stringify(st)); });
  await chunkPage("2.3");
  var cleaned = (await stored(gh)).chunks["2.3"];
  assert(!("found" in cleaned && typeof cleaned.found !== "object") && !("opened" in cleaned), "malformed found and opened records dropped");
  // Another default branch, and a list GitHub cut short.
  await linkRepo("tester/old-notes");
  await gh.waitForFunction(function () { return /too big/.test(document.querySelector("[data-repo-status]").textContent); });
  assert((await gh.locator("[data-repo-status]").textContent()).indexOf("branch master") !== -1, "default branch read");
  await chunkPage("3.1");
  assert(await gh.isChecked('[data-check="repo:1"]'), "found on the default branch");
  await gh.locator('[data-action="commit-answers"]').click();
  opened = await gh.evaluate(function () { return window.__opened; });
  assert(opened[0].indexOf("https://github.com/tester/old-notes/new/master?") === 0, "commit uses the default branch: " + opened[0]);
  // Rate limited: say when to try again, and do not ask again straight away.
  await linkRepo("tester/limited");
  await gh.waitForFunction(function () { return /limit/.test(document.querySelector("[data-repo-status]").textContent); });
  assert(/after \d+:\d\d/.test(await gh.locator("[data-repo-status]").textContent()), "limit says when to try again");
  var before = apiCalls.length;
  await chunkPage("3.1");
  assert(apiCalls.length === before, "no new request straight after an error");
  // A private or missing repo can not be read: say so and tick nothing.
  await linkRepo("tester/private-notes");
  await gh.waitForFunction(function () { return /private/.test(document.querySelector("[data-repo-status]").textContent); });
  await chunkPage("5.1");
  assert(await gh.locator(".check.is-found").count() === 0 && !(await gh.isChecked('[data-check="repo:0"]')), "nothing ticked for a private repo");
  await gh.goto(base + "progress.html"); await gh.waitForSelector("body[data-ready=true]");
  await gh.locator('[data-action="repo-clear"]').click();
  assert(!(await stored(gh)).prefs.repo && await gh.evaluate(function () { return localStorage.getItem("agency-repo-files"); }) === null, "unlink forgets the repo and its files");
  await ghCtx.close();

  // Unknown addresses get the 404 page, with a link home under the base path.
  var nf = await open("404.html");
  assert((await nf.locator("main h1").textContent()) === "Page not found", "404 page");
  assert((await nf.locator("main a.btn").getAttribute("href")) === basePath + "index.html", "404 links home");

  // Code tokens keep at least 4.5:1 contrast on the code background, in both themes.
  for (var scheme of ["light", "dark"]) {
    var ctxC = await browser.newContext({ colorScheme: scheme });
    var pc = await ctxC.newPage();
    await pc.goto(base + "chunks/2.2/");
    var worst = await pc.evaluate(function () {
      function rgb(c) { var m = c.match(/[\d.]+/g).map(Number); return m.slice(0, 3); }
      function lum(c) { return rgb(c).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
      var low = 99;
      document.querySelectorAll("figure.code").forEach(function (fig) {
        var bg = lum(getComputedStyle(fig).backgroundColor);
        fig.querySelectorAll("pre span[style]").forEach(function (sp) {
          if (!sp.textContent.trim()) return;
          var l = lum(getComputedStyle(sp).color), r = (Math.max(l, bg) + 0.05) / (Math.min(l, bg) + 0.05);
          if (r < low) low = r;
        });
      });
      return low;
    });
    assert(worst >= 4.5, scheme + " code contrast at least 4.5:1, lowest " + worst.toFixed(2));
    await ctxC.close();
  }

  assert(errors.length === 0, "no console errors: " + errors.join(" | "));
  await browser.close();
  server.close();
  console.log("ok: " + passed + " checks passed");
}

main().catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
