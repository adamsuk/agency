/* Learning site: renders course content from data/*.json. No dependencies. */
(function () {
  "use strict";

  var STORE_KEY = "agency-learning-progress-v1";
  var main = document.getElementById("main");
  var sidebar = document.getElementById("sidebar");
  var menuBtn = document.getElementById("menuBtn");
  var backdrop = document.getElementById("backdrop");
  var pill = document.getElementById("progressPill");

  var course = null;
  var chunks = [];
  var chunkById = {};

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) { /* storage unavailable */ }
  }
  var progress = loadProgress();

  function codeCard(text, lang) {
    return '<div class="codecard"><button class="copybtn" type="button" aria-label="Copy to clipboard">Copy</button>' +
      '<pre><code' + (lang ? ' class="lang-' + esc(lang) + '"' : "") + ">" + esc(text) + "</code></pre></div>";
  }
  function list(items, tag) {
    if (!items || !items.length) return "";
    return "<" + (tag || "ul") + ">" + items.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</" + (tag || "ul") + ">";
  }
  function table(cols, rows) {
    return '<div class="tablewrap"><table><thead><tr>' + cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody></table></div>";
  }
  function moduleOf(id) { return course.modules.filter(function (m) { return m.id === id; })[0]; }
  function chunksIn(mod) { return chunks.filter(function (c) { return c.mod === mod; }); }
  function chunkHref(id) { return "chunk.html?id=" + encodeURIComponent(id); }

  var milestones = [
    { id: "milestone-1", text: "Milestone 1: Assignment 1 done, memo written, 10 minute explanation recorded", meta: "4.5" },
    { id: "milestone-2", text: "Milestone 2: own eval task running, analysis and explanation", meta: "7.6" },
    { id: "milestone-3", text: "Milestone 3: capstone measured with your eval", meta: "9.3" }
  ];

  function overview() {
    var h = [];
    h.push('<section class="block" id="overview"><h1>' + esc(course.title) + '</h1><p class="meta">' + esc(course.meta) + "</p></section>");

    h.push('<section class="block" id="how-this-works"><h2>How this works</h2>');
    h.push("<p>This is a self-contained path through AI agents and agentic systems, pitched for someone who already ships code with agents. Each chunk teaches the core ideas on this Page, with explanations, examples and code. The source links are there if you want to go deeper.</p>");
    h.push("<p>Work through the chunks in order. Every chunk says what to learn, what you need first, how long it takes, which learning approach it uses, what to commit to your GitHub repo, and how to know you're done. Use the contents list or the menu to open a module or a single chunk.</p>");
    h.push('<div class="callout"><strong>Borrow Stanford\'s check</strong>Stanford lets students use AI to write code, then gives them 10 minutes to explain their design decisions and trade-offs. The milestones do the same. If you can\'t explain why, you haven\'t learned it yet.</div></section>');

    h.push('<section class="block" id="reviewer"><h2>Using your own agentic reviewer</h2>');
    h.push("<p>You can complete this course with your own reviewer agent, such as Claude Code, Codex, Cursor, Grok or a GitHub pull request review agent. The reviewer checks your work against each chunk's definition of done and questions your understanding. It never does the work for you.</p>");
    var steps = [
      ["Commit the chunk on a branch", "For example git checkout -b chunk-2.2, then add the chunk's files and commit."],
      ["Open a pull request, or run the reviewer locally", "gh pr create --fill opens a PR your review agent can comment on. Or point a local agent at the branch."],
      ["Paste the chunk's reviewer prompt", "Each chunk has one under Reviewer prompt. It names the files, the definition of done and the learning approach."],
      ["Answer its questions, fix what's flagged, then merge", "Commit your fixes on the same branch, ask for a re-review if needed, and merge when the verdict is pass."]
    ];
    h.push('<ol class="steps">' + steps.map(function (s) { return "<li><strong>" + esc(s[0]) + '</strong><span class="detail">' + esc(s[1]) + "</span></li>"; }).join("") + "</ol>");
    h.push(codeCard("git checkout -b chunk-2.2\n# do the chunk, add its files\ngit add notes/2.2-faded.md exercises/2.2-faded retrieval/2.2.md\ngit commit -m \"2.2 faded example\"\ngit push -u origin chunk-2.2\ngh pr create --fill   # optional: review through a pull request\n# after a pass verdict\ngit checkout main && git merge chunk-2.2 && git push", "bash"));
    h.push("<p>Setup: in chunk 0.1, add REVIEWER.md to agents-learning with these standing instructions. Some tools read AGENTS.md instead, so copy the same text there or point your tool at REVIEWER.md.</p>");
    h.push(codeCard(course.reviewerMd, "markdown"));
    h.push('<details open><summary>Ground rules for honest review</summary>' + list([
      "The reviewer must not write your answers or code. It asks questions, flags misconceptions and grades.",
      "Explain your work in your own words before the reviewer reveals anything.",
      "Grades are pass, needs work or fail, for each item in the definition of done, with reasons.",
      "For retrieval and review chunks, the reviewer quizzes you from memory rather than marking your notes.",
      "For projects and milestones, it does a code review plus a viva-style check of your design decisions."
    ]) + "</details>");
    h.push('<div class="callout"><strong>Watch the agent-reviewing-agent trap</strong>If an agent wrote the code and another agent reviews it, both can agree it\'s fine while you still can\'t explain it. The reviewer can check the code, but only you can show understanding. If you can\'t answer its questions, the chunk isn\'t done.</div></section>');

    h.push('<section class="block" id="how-this-teaches"><h2>How this Page teaches</h2>');
    h.push(table(["Approach", "Used for", "Why, from the research"], [
      ["Worked, then faded, examples", "New technical patterns, such as the agent loop, BM25 and framework approval", "Studying a full solution first lowers load for complex tasks; removing help gradually hands the work to you (Paas and van Merriënboer, 2020)."],
      ["Retrieval practice", "Concepts such as memory types, eval metrics and LLM basics", "Recalling from memory beats rereading (Dunlosky et al., 2013; 2021 classroom review)."],
      ["Spaced review", "Review chunks at about 1, 7 and 21 days", "Spaced retrieval beats doing it all at once (2020 meta-analysis)."],
      ["Interleaving", "Mixed scenarios across retrieval, tools and agent patterns", "Mixing related problems makes you choose the right approach, not just repeat the last one (Dunlosky et al., 2013, rated interleaving moderate utility)."],
      ["Elaboration and self-explanation", "Architecture and design trade-offs, such as multi-agent, frameworks and safety", "Explaining why a choice beats its alternatives builds judgement."],
      ["Project-based and deliberate practice", "Building the loop, MCP server, Stanford assignments and capstone", "Real builds with feedback from tests and transcripts, focused on weak spots."],
      ["Feynman write-up, learning in public", "Milestone explanations and the final consolidation", "Teaching it in plain words exposes gaps."],
      ["Accountability", "Your GitHub learning log and commit history", "Self-paced courses have low completion, median around 13% across MOOCs (Jordan, 2015), so a visible record and deadlines help."]
    ]) + "</section>");

    h.push('<section class="block" id="learning-repo"><h2>Your GitHub learning repo</h2>');
    h.push("<p>Chunk 0.1 sets up a private repo, agents-learning, with notes, exercises, retrieval, reflections and reviews folders and a README learning log. Every chunk lists the files to add and the commit commands. The three milestones go in separate repos: agents-milestone-1-harness, agents-milestone-2-evals and agents-milestone-3-capstone.</p>");
    h.push(codeCard("agents-learning/\n  README.md       learning log, one row per chunk\n  notes/          one file per chunk\n  exercises/      small code, one folder per chunk\n  retrieval/      self-check answers written from memory\n  reflections/    explain-it-back write-ups and milestone reviews\n  reviews/        spaced review answers and revisit.md", "text"));
    h.push("</section>");
    return h.join("\n");
  }

  function chunkHtml(c) {
    var h = [];
    h.push('<article class="chunk" id="chunk-' + esc(c.id) + '" data-chunk="' + esc(c.id) + '">');
    h.push("<h3>" + esc(c.id + " " + c.title) + '</h3><p class="chunk-time">' + esc(c.time) + "</p>");
    h.push('<dl class="facts">');
    h.push('<dt>Goal</dt><dd><span class="label">Learning objective.</span> ' + esc(c.objective) + "</dd>");
    h.push('<dt>Before</dt><dd><span class="label">Prerequisites.</span> ' + esc(c.prereq) + "</dd>");
    h.push('<dt>Time</dt><dd><span class="label">Time estimate.</span> ' + esc(c.time) + "</dd>");
    h.push('<dt>Method</dt><dd><span class="label">' + esc(c.approach) + ".</span> " + esc(c.why) + "</dd>");
    h.push("</dl>");
    (c.explain || []).forEach(function (p) { h.push("<p>" + esc(p) + "</p>"); });
    if (c.concepts) h.push(list(c.concepts));
    (c.code || []).forEach(function (k) { h.push(codeCard(k.text, k.lang)); });
    if (c.example) h.push("<p><strong>Example:</strong> " + esc(c.example) + "</p>");

    h.push("<details open><summary>In your GitHub repo</summary>" + list(c.repo) + codeCard(c.commit, "bash") + "</details>");
    h.push("<details open><summary>Definition of done</summary>" + list(c.done) + "</details>");
    h.push("<details><summary>Self-check</summary><p>Answer from memory first, then open each question to check.</p>" +
      (c.quiz || []).map(function (qa) { return '<details class="qa"><summary>' + esc(qa.q) + "</summary><p>" + esc(qa.a) + "</p></details>"; }).join("") + "</details>");
    h.push('<details><summary>Reviewer prompt</summary><p>Commit this chunk on a branch, then paste this into your own reviewer.</p>' + codeCard(c.reviewPrompt, "text") + "</details>");
    course.gates.filter(function (g) { return g.after === c.id; }).forEach(function (g) {
      h.push('<details class="gate" id="gate-' + esc(g.id) + '"><summary>' + esc(g.heading) + "</summary><p>Run this after finishing the last chunk, over the whole module or milestone.</p>" + codeCard(g.prompt, "text") + "</details>");
    });
    h.push('<details><summary>Go deeper</summary><ul class="resources">' + (c.deeper || []).map(function (d) {
      return '<li><a href="' + esc(d.href) + '" target="_blank" rel="noopener">' + esc(d.title) + "</a>" + (d.note ? '<span class="note">' + esc(d.note) + "</span>" : "") + "</li>";
    }).join("") + "</ul></details>");
    h.push('<label class="chunk-done"><input type="checkbox" data-progress="chunk-' + esc(c.id) + '"> Mark chunk ' + esc(c.id) + " as done</label>");
    h.push("</article>");
    return h.join("\n");
  }

  function contentsHtml() {
    var h = ['<section class="block" id="contents"><h2>Contents</h2>'];
    h.push("<p>Open a chunk to read it on its own page. A tick means that chunk is marked done.</p>");
    course.modules.forEach(function (m) {
      h.push('<div class="module-head" id="module-' + esc(m.id) + '"><h2>' + esc(m.label) + '</h2><p class="module-goal">' + esc(m.goal) + "</p></div>");
      h.push('<ul class="contents">');
      chunksIn(m.id).forEach(function (c) {
        h.push('<li><a href="' + esc(chunkHref(c.id)) + '">' +
          '<span class="tick" data-tick="chunk-' + esc(c.id) + '"></span>' +
          '<span class="cid">' + esc(c.id) + "</span>" +
          '<span class="ctitle">' + esc(c.title) + "</span>" +
          '<span class="ctime">' + esc(c.time) + "</span></a></li>");
      });
      h.push("</ul>");
    });
    h.push("</section>");
    return h.join("\n");
  }

  function trackerRow(id, text, meta) {
    var on = !!progress[id];
    return '<label class="done-row' + (on ? " checked" : "") + '"><input type="checkbox" data-progress="' + esc(id) + '"' + (on ? " checked" : "") + '><span class="txt">' + esc(text) +
      (meta ? ' <span class="small">(' + esc(meta) + ")</span>" : "") + "</span></label>";
  }

  function closing() {
    var h = [];
    h.push('<section class="block" id="schedule"><h2>Suggested 12 week schedule</h2>');
    h.push(table(["Week", "Chunks", "Review"], course.weeks));
    h.push("<p>Plan on about 5 to 6 hours a week. Reviews come before new material. If a week slips, move the milestone weeks rather than skipping reviews.</p></section>");

    h.push('<section class="block" id="progress"><h2>Progress tracker</h2>');
    h.push('<p class="small">Tick chunks as you finish them. Progress is saved in this browser only.</p>');
    h.push('<div class="progressbar" aria-hidden="true"><div id="progressFill"></div></div><p id="progressText" class="small"></p>');
    chunks.forEach(function (c) { h.push(trackerRow("chunk-" + c.id, c.id + " " + c.title, moduleOf(c.mod).label)); });
    h.push("<h3>Milestones</h3>");
    milestones.forEach(function (m) { h.push(trackerRow(m.id, m.text, m.meta)); });
    h.push('<p><button class="iconbtn" type="button" id="resetProgress">Reset progress</button></p></section>');

    h.push('<section class="block" id="post-resources"><h2>Every resource from the post</h2><p class="small">All 13 links resolved and checked on 18 Dec 2026</p>');
    h.push('<ol class="resources">' + course.postResources.map(function (r) {
      return '<li><a href="' + esc(r.href) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a> <span class="note">' + esc(r.by) + "</span></li>";
    }).join("") + "</ol></section>");

    h.push('<section class="block" id="learning-sources"><h2>Sources on learning</h2><ul class="resources">' + course.learningSources.map(function (r) {
      return '<li><a href="' + esc(r.href) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a> <span class="note">' + esc(r.date) + "</span></li>";
    }).join("") + "</ul></section>");

    h.push('<p class="footer">Put together for Scott on 18 Dec 2026. Explanations are written for this Page; follow the go deeper links for the original sources.</p>');
    return h.join("\n");
  }

  function sidebarHtml() {
    var h = ['<div class="group">Course</div>'];
    [["overview", "Overview"], ["how-this-works", "How this works"], ["reviewer", "Using your own agentic reviewer"], ["how-this-teaches", "How this Page teaches"], ["learning-repo", "Your GitHub learning repo"]].forEach(function (x) {
      h.push('<a href="#' + x[0] + '"><span class="tick"></span>' + esc(x[1]) + "</a>");
    });
    course.modules.forEach(function (m) {
      h.push('<a class="mod" href="#module-' + esc(m.id) + '"><span class="tick"></span>' + esc(m.label) + "</a>");
      chunksIn(m.id).forEach(function (c) {
        h.push('<a href="' + esc(chunkHref(c.id)) + '" data-nav="chunk-' + esc(c.id) + '"><span class="tick" data-tick="chunk-' + esc(c.id) + '"></span>' + esc(c.id + " " + c.title) + "</a>");
      });
    });
    h.push('<div class="group">More</div>');
    [["schedule", "12 week schedule"], ["progress", "Progress tracker"], ["post-resources", "Resources from the post"], ["learning-sources", "Sources on learning"]].forEach(function (x) {
      h.push('<a href="#' + x[0] + '"><span class="tick"></span>' + esc(x[1]) + "</a>");
    });
    return h.join("\n");
  }

  function refreshProgress() {
    var boxes = document.querySelectorAll("input[data-progress]");
    boxes.forEach(function (b) {
      var on = !!progress[b.getAttribute("data-progress")];
      b.checked = on;
      var row = b.closest(".done-row");
      if (row) row.classList.toggle("checked", on);
    });
    var done = 0;
    chunks.forEach(function (c) {
      var on = !!progress["chunk-" + c.id];
      if (on) done++;
      document.querySelectorAll('[data-tick="chunk-' + c.id + '"]').forEach(function (t) {
        t.textContent = on ? "\u2713" : "";
      });
    });
    var pct = chunks.length ? Math.round((done / chunks.length) * 100) : 0;
    var fill = document.getElementById("progressFill");
    if (fill) fill.style.width = pct + "%";
    var txt = done + " of " + chunks.length + " chunks done";
    var pt = document.getElementById("progressText");
    if (pt) pt.textContent = txt;
    pill.textContent = txt;
  }

  function closeMenu() {
    sidebar.classList.remove("open");
    backdrop.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
  }

  function isChunkPage() {
    return /(?:^|\/)chunk\.html$/.test(location.pathname || "");
  }

  function pageQuery(name) {
    var q = location.search.charAt(0) === "?" ? location.search.slice(1) : location.search;
    if (!q) return "";
    var parts = q.split("&");
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      var k = eq < 0 ? parts[i] : parts[i].slice(0, eq);
      var v = eq < 0 ? "" : parts[i].slice(eq + 1);
      try { k = decodeURIComponent(k.replace(/\+/g, " ")); } catch (e) { /* keep raw key */ }
      if (k !== name) continue;
      try { return decodeURIComponent(v.replace(/\+/g, " ")); } catch (e2) { return v; }
    }
    return "";
  }

  function hashChunkId(order) {
    var raw = (location.hash || "").slice(1);
    if (!raw) return "";
    try { raw = decodeURIComponent(raw); } catch (e) { /* keep raw hash */ }
    if (raw.indexOf("chunk-") === 0) raw = raw.slice(6);
    return order.indexOf(raw) === -1 ? "" : raw;
  }

  // Old index links (#chunk-3.2 or #3.2) open the matching chunk page.
  function redirectHashChunk() {
    if (isChunkPage() || !course || !course.chunkOrder) return false;
    var id = hashChunkId(course.chunkOrder);
    if (!id) return false;
    location.replace("chunk.html?id=" + encodeURIComponent(id));
    return true;
  }

  function chunkLinkId(href) {
    if (!href) return "";
    if (href.indexOf("#chunk-") === 0) return href.slice("#chunk-".length);
    var prefix = "chunk.html?id=";
    if (href.indexOf(prefix) !== 0) return "";
    var v = href.slice(prefix.length);
    try { return decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { return v; }
  }

  function orderedChunk(id, delta) {
    var order = course.chunkOrder || [];
    var i = order.indexOf(id);
    if (i < 0) return null;
    var nextId = order[i + delta];
    if (!nextId) return null;
    var found = chunkById[nextId];
    return found && found.id === nextId ? found : null;
  }

  function neighborLink(c, label, rel) {
    if (!c) return "<span></span>";
    return '<a rel="' + rel + '" href="' + esc(chunkHref(c.id)) + '">' + esc(label + " " + c.id + " " + c.title) + "</a>";
  }

  function pagerHtml(c) {
    return '<nav class="pager" aria-label="Nearby chunks">' +
      neighborLink(orderedChunk(c.id, -1), "Previous", "prev") +
      '<a href="index.html#contents">Back to contents</a>' +
      neighborLink(orderedChunk(c.id, 1), "Next", "next") +
      "</nav>";
  }

  function scrollToTop() {
    if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
  }

  function prepareChunkSidebar(activeId) {
    var brand = document.querySelector("a.brand");
    if (brand) brand.setAttribute("href", "index.html#overview");
    sidebar.querySelectorAll("a").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      var cid = chunkLinkId(href);
      if (cid) {
        a.setAttribute("href", chunkHref(cid));
        a.classList.toggle("active", cid === activeId);
      } else if (href.charAt(0) === "#") {
        a.setAttribute("href", "index.html" + href);
        a.classList.remove("active");
      }
    });
  }

  function renderChunkPage() {
    var id = pageQuery("id");
    var rec = id ? chunkById[id] : null;
    var c = rec && rec.id === id ? rec : null;
    prepareChunkSidebar(c ? c.id : "");
    if (!c) {
      main.innerHTML = '<p>Chunk not found. <a href="index.html">Back to the course</a></p>';
      scrollToTop();
      return;
    }
    document.title = c.id + " " + c.title + " | " + course.title;
    main.innerHTML = '<p><a href="index.html#contents">Back to contents</a></p>' +
      pagerHtml(c) + chunkHtml(c) + pagerHtml(c);
    scrollToTop();
  }

  function goToHash() {
    if (redirectHashChunk()) return;
    var id = decodeURIComponent((location.hash || "").slice(1));
    if (!id) return;
    var el = document.getElementById(id);
    if (!el && chunkById[id]) el = document.getElementById("chunk-" + id);
    if (!el) return;
    // open collapsed prompts when linking straight to a gate
    if (el.tagName === "DETAILS") el.open = true;
    el.scrollIntoView({ block: "start" });
    sidebar.querySelectorAll("a").forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + el.id); });
  }

  function wire() {
    document.addEventListener("change", function (e) {
      var b = e.target;
      if (b && b.matches && b.matches("input[data-progress]")) {
        progress[b.getAttribute("data-progress")] = b.checked;
        if (!b.checked) delete progress[b.getAttribute("data-progress")];
        saveProgress(progress);
        refreshProgress();
      }
    });
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest(".copybtn");
      if (btn) {
        var code = btn.parentNode.querySelector("code");
        var text = code ? code.textContent : "";
        var done = function () { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy"; }, 1500); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
        } else { fallbackCopy(text); done(); }
        return;
      }
      if (e.target.closest && e.target.closest("#resetProgress")) {
        progress = {};
        saveProgress(progress);
        refreshProgress();
        return;
      }
      if (e.target.closest && e.target.closest("#sidebar a")) closeMenu();
    });
    menuBtn.addEventListener("click", function () {
      var open = !sidebar.classList.contains("open");
      sidebar.classList.toggle("open", open);
      backdrop.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    backdrop.addEventListener("click", closeMenu);
    window.addEventListener("hashchange", goToHash);
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  function getJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("Failed to load " + url + ": " + r.status); return r.json(); });
  }

  getJson("data/course.json").then(function (c) {
    course = c;
    // Hold the promise so the long page does not flash before the browser leaves.
    if (redirectHashChunk()) return new Promise(function () {});
    return Promise.all(course.chunkOrder.map(function (id) { return getJson("data/chunks/" + id + ".json"); }));
  }).then(function (list) {
    chunks = list;
    chunks.forEach(function (c) { chunkById[c.id] = c; });
    sidebar.innerHTML = sidebarHtml();
    document.title = course.title;
    if (isChunkPage()) renderChunkPage();
    else main.innerHTML = overview() + contentsHtml() + closing();
    wire();
    refreshProgress();
    if (!isChunkPage()) goToHash();
    document.body.setAttribute("data-ready", "true");
  }).catch(function (err) {
    main.innerHTML = "<p>Could not load the course content. " + esc(err.message) + "</p>";
    console.error(err);
  });
})();
