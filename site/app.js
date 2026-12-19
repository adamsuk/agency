/* Agency learning site. Renders the course from data/*.json with no dependencies.
   Pages: home (index.html), chunk (chunk.html?id=), review, progress and guide.
   Progress lives in localStorage under STORE_KEY. */
(function () {
  "use strict";

  var PAGE = document.body.getAttribute("data-page") || "home";
  var STORE_KEY = "agency-learning-v2";
  var OLD_KEY = "agency-learning-progress-v1";
  var INTERVALS = [1, 7, 21, 60, 120];
  var MASTERED_BOX = 3;
  var app = document.getElementById("app");

  var course = null;
  var chunks = [];
  var byId = {};
  var pageRefresh = function () {};
  var syncing = false;
  var observers = [];

  var MILESTONES = [
    { id: "milestone-1", n: 1, chunk: "4.5", title: "Agent harness", text: "Assignment 1 done, memo written, 10 minute explanation recorded" },
    { id: "milestone-2", n: 2, chunk: "7.6", title: "Your own eval task", text: "Own eval task running, analysis and explanation" },
    { id: "milestone-3", n: 3, chunk: "9.3", title: "Capstone", text: "Capstone measured with your eval" }
  ];

  var APPROACHES = {
    worked: { label: "Worked, then faded, examples", short: "Worked example", icon: "layers", hue: 215,
      used: "New technical patterns, such as the agent loop, BM25 and framework approval",
      why: "Studying a full solution first lowers load for complex tasks; removing help gradually hands the work to you (Paas and van Merri\u00ebnboer, 2020)." },
    retrieval: { label: "Retrieval practice", short: "Retrieval", icon: "bulb", hue: 268,
      used: "Concepts such as memory types, eval metrics and LLM basics",
      why: "Recalling from memory beats rereading (Dunlosky et al., 2013; 2021 classroom review)." },
    spaced: { label: "Spaced review", short: "Spaced review", icon: "repeat", hue: 292,
      used: "Review chunks at about 1, 7 and 21 days",
      why: "Spaced retrieval beats doing it all at once (2020 meta-analysis)." },
    interleave: { label: "Interleaving", short: "Interleaving", icon: "shuffle", hue: 178,
      used: "Mixed scenarios across retrieval, tools and agent patterns",
      why: "Mixing related problems makes you choose the right approach, not just repeat the last one (Dunlosky et al., 2013, rated interleaving moderate utility)." },
    elaborate: { label: "Elaboration and self-explanation", short: "Elaboration", icon: "message", hue: 36,
      used: "Architecture and design trade-offs, such as multi-agent, frameworks and safety",
      why: "Explaining why a choice beats its alternatives builds judgement." },
    project: { label: "Project-based and deliberate practice", short: "Project", icon: "wrench", hue: 148,
      used: "Building the loop, MCP server, Stanford assignments and capstone",
      why: "Real builds with feedback from tests and transcripts, focused on weak spots." },
    feynman: { label: "Feynman write-up, learning in public", short: "Feynman", icon: "pencil", hue: 12,
      used: "Milestone explanations and the final consolidation",
      why: "Teaching it in plain words exposes gaps." },
    account: { label: "Accountability", short: "Accountability", icon: "flag", hue: 340,
      used: "Your GitHub learning log and commit history",
      why: "Self-paced courses have low completion, median around 13% across MOOCs (Jordan, 2015), so a visible record and deadlines help." }
  };
  var APPROACH_KEYS = [
    ["worked", /worked|faded/], ["spaced", /spaced/], ["retrieval", /retrieval/], ["interleave", /interleav/],
    ["elaborate", /elaboration|self-explanation/], ["project", /project|deliberate/], ["feynman", /feynman/], ["account", /accountab/]
  ];

  var STEPS = [
    { id: "learn", label: "Learn", icon: "book", blurb: "Read the explanation and work through the examples." },
    { id: "recall", label: "Recall", icon: "bulb", blurb: "Answer from memory first, then check. Effortful recall is what makes it stick." },
    { id: "build", label: "Build", icon: "git", blurb: "Add these files to your agents-learning repo and commit." },
    { id: "check", label: "Check", icon: "target", blurb: "Tick each item only when it is really true." },
    { id: "review", label: "Review", icon: "shield", blurb: "Have your own reviewer agent question your work." }
  ];

  /* ---------- icons ---------- */
  var ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3v1h6v-1c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    git: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 9v6"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    focus: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    play: '<path d="m7 4 13 8-13 8z"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    circle: '<circle cx="12" cy="12" r="9"/>'
  };
  function icon(name, cls) {
    return '<svg class="ico' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }
  var LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)"/><path d="M10.5 20.5a7 7 0 1 1 11 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="m19 21.5 3 -1 .6 3.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="15.5" r="2.6" fill="#fff"/></svg>';

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseDay(k) { var p = String(k).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(k, n) { var d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }
  function daysBetween(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDay(k) { var d = parseDay(k); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function relDay(k) {
    var n = daysBetween(dayKey(), k);
    if (n <= 0) return n === 0 ? "today" : "overdue";
    if (n === 1) return "tomorrow";
    if (n < 14) return "in " + n + " days";
    return fmtDay(k);
  }
  function parseMins(t) {
    var m = String(t).match(/(\d+)(?:\s*to\s*(\d+))?/);
    if (!m) return 60;
    return m[2] ? (Number(m[1]) + Number(m[2])) / 2 : Number(m[1]);
  }
  function fmtMins(m) {
    m = Math.round(m);
    if (m < 60) return m + "m";
    var h = Math.floor(m / 60), r = m % 60;
    return h + "h" + (r ? " " + r + "m" : "");
  }
  function chunkHref(id, step) { return "chunk.html?id=" + encodeURIComponent(id) + (step ? "#" + step : ""); }
  function moduleOf(id) { return course.modules.filter(function (m) { return m.id === id; })[0]; }
  function chunksIn(mod) { return chunks.filter(function (c) { return c.mod === mod; }); }
  function modIndex(mod) { return course.modules.indexOf(moduleOf(mod)); }
  function modHue(mod) { return Math.round((modIndex(mod) * 36 + 232) % 360); }
  function modStyle(mod) { return ' style="--mh:' + modHue(mod) + '"'; }
  function modNum(m) { return String(m.label).split(".")[0]; }
  function modName(m) { return String(m.label).replace(/^\d+\.\s*/, ""); }
  function approachKey(text) {
    var t = String(text || "").toLowerCase(), best = null, at = Infinity;
    APPROACH_KEYS.forEach(function (k) { var i = t.search(k[1]); if (i !== -1 && i < at) { at = i; best = k[0]; } });
    return best || "elaborate";
  }
  function approachChip(c) {
    var a = APPROACHES[approachKey(c.approach)];
    return '<span class="chip chip-approach" style="--ah:' + a.hue + '" title="' + esc(a.label + ". " + a.why) + '">' + icon(a.icon) + esc(c.approach) + "</span>";
  }
  function reducedMotion() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }

  /* ---------- tiny syntax highlighter ---------- */
  var PY_KW = "def|return|if|else|elif|for|while|in|import|from|as|class|with|try|except|raise|not|and|or|None|True|False|lambda|yield|async|await|pass|break|continue|is|print";
  var SH_KW = "git|gh|python3?|pip|npm|npx|node|cd|mkdir|echo|cat|export|curl|touch|ls|uv";
  function highlight(text, lang) {
    var re;
    if (lang === "python") re = new RegExp("(#[^\\n]*)|(\"\"\"[\\s\\S]*?\"\"\"|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*')|\\b(" + PY_KW + ")\\b|\\b(\\d+(?:\\.\\d+)?)\\b", "g");
    else if (lang === "bash") re = new RegExp("(#[^\\n]*)|(\"(?:\\\\.|[^\"\\\\\\n])*\"|'[^'\\n]*')|(^|\\n|&& |\\| )(" + SH_KW + ")\\b|( --?[a-zA-Z][\\w-]*)", "g");
    else if (lang === "json") re = /()("(?:\\.|[^"\\\n])*")()|\b(-?\d+(?:\.\d+)?|true|false|null)\b/g;
    else if (lang === "markdown") re = /(^#{1,6} [^\n]*|(?:\n)#{1,6} [^\n]*)|()()()/g;
    else return esc(text);
    var out = "", last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(text))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      out += esc(text.slice(last, m.index));
      var cls = m[1] ? "tk-com" : m[2] ? "tk-str" : m[3] ? "tk-kw" : "tk-num", tok = m[0];
      if (lang === "markdown") cls = "tk-kw";
      if (lang === "bash" && !m[1] && !m[2]) {
        // group 3 is the separator before a command word, group 4 the word, group 5 a flag
        if (m[4]) { out += esc(m[3] || ""); tok = m[4]; cls = "tk-kw"; } else { cls = "tk-flag"; }
      }
      out += '<span class="' + cls + '">' + esc(tok) + "</span>";
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }
  function codeCard(text, lang, label) {
    var shown = lang && lang !== "text" ? lang : "";
    return '<figure class="code"><figcaption><span class="code-lang">' + esc(label || shown || "text") + '</span>' +
      '<button class="copybtn" type="button" data-action="copy" aria-label="Copy to clipboard">' + icon("copy") + '<span>Copy</span></button></figcaption>' +
      '<pre tabindex="0"><code' + (shown ? ' class="lang-' + esc(shown) + '"' : "") + ">" + highlight(text, shown) + "</code></pre></figure>";
  }

  /* ---------- state ---------- */
  function blank() { return { v: 2, chunks: {}, milestones: {}, cards: {}, activity: {}, last: null, startDate: null, prefs: {} }; }
  function normalise(s) {
    var b = blank();
    if (!s || typeof s !== "object") return b;
    Object.keys(b).forEach(function (k) { if (s[k] === undefined || s[k] === null) s[k] = b[k]; });
    ["chunks", "milestones", "cards", "activity", "prefs"].forEach(function (k) { if (typeof s[k] !== "object" || Array.isArray(s[k])) s[k] = {}; });
    var DAY = /^\d{4}-\d{2}-\d{2}$/, GRADES = { got: 1, partly: 1, missed: 1 };
    function dayOr(v) { return typeof v === "string" && DAY.test(v) ? v : undefined; }
    Object.keys(s.activity).forEach(function (k) { var n = Number(s.activity[k]); if (!DAY.test(k) || !(n > 0)) delete s.activity[k]; else s.activity[k] = Math.floor(n); });
    Object.keys(s.milestones).forEach(function (k) { if (!/^milestone-\d$/.test(k)) delete s.milestones[k]; else s.milestones[k] = dayOr(s.milestones[k]) || "2026-01-01"; });
    Object.keys(s.cards).forEach(function (k) {
      var c = s.cards[k];
      if (!c || typeof c !== "object" || !dayOr(c.due)) { delete s.cards[k]; return; }
      c.box = Math.max(0, Math.min(INTERVALS.length - 1, Math.floor(Number(c.box)) || 0));
      c.reps = Math.floor(Number(c.reps)) || 0;
      c.last = dayOr(c.last);
    });
    Object.keys(s.chunks).forEach(function (id) {
      var c = s.chunks[id];
      if (!c || typeof c !== "object") { delete s.chunks[id]; return; }
      if (c.s !== "done" && c.s !== "active") delete c.s;
      ["done", "started"].forEach(function (f) { c[f] = dayOr(c[f]); });
      if (c.grade && typeof c.grade === "object") Object.keys(c.grade).forEach(function (i) { if (!GRADES[c.grade[i]]) delete c.grade[i]; }); else delete c.grade;
      if (c.ans && typeof c.ans === "object") Object.keys(c.ans).forEach(function (i) { c.ans[i] = String(c.ans[i]); }); else delete c.ans;
      c.reviewed = !!c.reviewed;
    });
    s.startDate = dayOr(s.startDate) || null;
    if (s.last !== null && typeof s.last !== "string") s.last = null;
    if (["light", "dark", "system"].indexOf(s.prefs.theme) === -1) delete s.prefs.theme;
    s.prefs.focus = !!s.prefs.focus;
    s.v = 2;
    return s;
  }
  function fromV1(old) {
    var s = blank();
    Object.keys(old || {}).forEach(function (k) {
      if (!old[k]) return;
      if (k.indexOf("chunk-") === 0) s.chunks[k.slice(6)] = { s: "done", done: dayKey() };
      else if (k.indexOf("milestone-") === 0) s.milestones[k] = dayKey();
    });
    return s;
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return normalise(JSON.parse(raw));
      var old = localStorage.getItem(OLD_KEY);
      if (old) return fromV1(JSON.parse(old));
    } catch (e) { /* storage unavailable or corrupt */ }
    return blank();
  }
  var state = load();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
    refreshChrome();
    pageRefresh();
  }
  function bump() { var k = dayKey(); state.activity[k] = (state.activity[k] || 0) + 1; }
  function cs(id) { return state.chunks[id] || {}; }
  function cw(id) { return state.chunks[id] || (state.chunks[id] = {}); }
  function isDone(id) { return cs(id).s === "done"; }
  function doneCount() { return chunks.filter(function (c) { return isDone(c.id); }).length; }
  function allTicked(arr, n) { if (!n) return true; for (var i = 0; i < n; i++) if (!(arr && arr[i])) return false; return true; }
  function stepDone(c, step) {
    var s = cs(c.id);
    if (step === "learn") return !!(s.seen && s.seen.learn);
    if (step === "recall") return (c.quiz || []).every(function (q, i) { return s.grade && s.grade[i]; });
    if (step === "build") return allTicked(s.repo, (c.repo || []).length);
    if (step === "check") return allTicked(s.dod, (c.done || []).length);
    if (step === "review") return !!s.reviewed;
    return false;
  }
  function stepsDone(c) { return STEPS.filter(function (st) { return stepDone(c, st.id); }).length; }
  function status(c) {
    var s = cs(c.id);
    if (s.s === "done") return "done";
    if (s.s === "active" || stepsDone(c) > 0) return "active";
    return "new";
  }
  function firstOpenStep(c) {
    for (var i = 0; i < STEPS.length; i++) if (!stepDone(c, STEPS[i].id)) return STEPS[i].id;
    return "finish";
  }
  function resumeChunk() {
    if (state.last && byId[state.last] && !isDone(state.last)) return byId[state.last];
    var act = chunks.filter(function (c) { return status(c) === "active"; })[0];
    if (act) return act;
    return chunks.filter(function (c) { return !isDone(c.id); })[0] || null;
  }
  function streak() {
    var k = dayKey(), n = 0;
    if (!state.activity[k]) k = addDays(k, -1);
    while (state.activity[k]) { n++; k = addDays(k, -1); }
    return n;
  }
  function longestStreak() {
    var days = Object.keys(state.activity).filter(function (k) { return state.activity[k]; }).sort();
    var best = 0, run = 0, prev = null;
    days.forEach(function (k) { run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = k; });
    return best;
  }

  /* ---------- spaced review cards ---------- */
  function cardKey(id, i) { return id + ":" + i; }
  function ensureCards(c, dueDay) {
    (c.quiz || []).forEach(function (q, i) {
      var k = cardKey(c.id, i);
      if (!state.cards[k]) state.cards[k] = { box: 0, due: dueDay };
    });
  }
  function cardList() {
    return Object.keys(state.cards).map(function (k) {
      var p = k.split(":"), c = byId[p[0]], q = c && c.quiz && c.quiz[Number(p[1])];
      return q ? { key: k, chunk: c, i: Number(p[1]), q: q, card: state.cards[k] } : null;
    }).filter(Boolean);
  }
  function dueCards() { var t = dayKey(); return cardList().filter(function (x) { return x.card.due <= t; }); }
  function nextInterval(card, grade) {
    if (grade === "missed") return { box: 0, days: 1 };
    if (grade === "partly") return { box: card.box, days: Math.max(1, Math.ceil(INTERVALS[card.box] / 2)) };
    var box = Math.min(card.box + 1, INTERVALS.length - 1);
    return { box: box, days: INTERVALS[box] };
  }
  function gradeCard(key, grade) {
    var card = state.cards[key];
    if (!card) return;
    var n = nextInterval(card, grade);
    card.box = n.box; card.due = addDays(dayKey(), n.days); card.last = dayKey(); card.reps = (card.reps || 0) + 1;
    bump();
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // Interleave: avoid two cards from the same chunk back to back where possible.
  function interleave(list) {
    var pool = shuffle(list.slice()), out = [];
    while (pool.length) {
      var prev = out.length ? out[out.length - 1].chunk.id : null;
      var i = 0;
      while (i < pool.length && pool[i].chunk.id === prev) i++;
      if (i === pool.length) i = 0;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  /* ---------- parsing course text ---------- */
  function idsInText(text) {
    var order = course.chunkOrder, out = [];
    String(text).replace(/(\d+\.\d+) to (\d+\.\d+)/g, function (m, a, b) {
      var i = order.indexOf(a), j = order.indexOf(b);
      if (i !== -1 && j !== -1) for (var k = i; k <= j; k++) out.push(order[k]);
      return m;
    });
    (String(text).match(/\d+\.\d+/g) || []).forEach(function (id) { if (byId[id]) out.push(id); });
    var seen = {};
    out = out.filter(function (id) { if (seen[id]) return false; seen[id] = 1; return true; });
    return out.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  }
  function weekChunks(w) { return idsInText(w[1]); }
  function prereqIds(c) {
    var t = String(c.prereq || ""), ids = idsInText(t);
    t.replace(/Modules? (\d+)(?: and (\d+))?/g, function (m, a, b) {
      [a, b].forEach(function (n) {
        if (n === undefined) return;
        var mod = course.modules[Number(n)];
        if (mod) chunksIn(mod.id).forEach(function (x) { ids.push(x.id); });
      });
      return m;
    });
    t.replace(/Milestone (\d)/g, function (m, n) {
      var ms = MILESTONES[Number(n) - 1];
      if (ms) ids.push(ms.chunk);
      return m;
    });
    var order = course.chunkOrder, seen = {};
    return ids.filter(function (id) { if (seen[id] || id === c.id || order.indexOf(id) > order.indexOf(c.id)) return false; seen[id] = 1; return true; })
      .sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  }
  function linkPrereq(text) {
    return esc(text).replace(/\b(\d+\.\d+)\b/g, function (m) {
      return byId[m] ? '<a href="' + esc(chunkHref(m)) + '">' + m + "</a>" : m;
    }).replace(/\bModule (\d+)\b/g, function (m, n) {
      var mod = course.modules[Number(n)];
      return mod ? '<a href="index.html#module-' + esc(mod.id) + '">' + m + "</a>" : m;
    });
  }
  function totalMins(list) { return list.reduce(function (s, c) { return s + parseMins(c.time); }, 0); }

  /* ---------- chrome: header, sidebar, tab bar, dialogs ---------- */
  var NAV = [
    { page: "home", href: "index.html", label: "Home", icon: "home" },
    { page: "guide", href: "guide.html", label: "Guide", icon: "compass" },
    { page: "review", href: "review.html", label: "Review", icon: "cards", badge: true },
    { page: "progress", href: "progress.html", label: "Progress", icon: "chart" }
  ];
  function navLinks(cls) {
    return NAV.map(function (n) {
      var cur = n.page === PAGE;
      return '<a class="' + cls + (cur ? " is-current" : "") + '" href="' + n.href + '"' + (cur ? ' aria-current="page"' : "") + ">" +
        icon(n.icon) + "<span>" + n.label + "</span>" + (n.badge ? '<b class="due-badge" data-due-badge hidden></b>' : "") + "</a>";
    }).join("");
  }
  function ringSvg(pct, cls) {
    return '<svg class="ring ' + (cls || "") + '" viewBox="0 0 36 36" aria-hidden="true"><circle class="ring-bg" cx="18" cy="18" r="15.5"/>' +
      '<circle class="ring-fg" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="' + pct + ' 100"/></svg>';
  }
  function renderChrome() {
    app.innerHTML =
      '<a class="skip" href="#main">Skip to content</a>' +
      '<header class="topbar">' +
        '<button id="menuBtn" class="iconbtn menu-btn" type="button" aria-label="Open course map" aria-expanded="false" aria-controls="sidebar">' + icon("menu") + "</button>" +
        '<a class="brand" href="index.html">' + LOGO + '<span class="brand-text"><b>Agency</b><small>AI agents, async</small></span></a>' +
        '<nav class="topnav" aria-label="Main">' + navLinks("topnav-link") + "</nav>" +
        '<div class="top-actions">' +
          '<button id="searchBtn" class="search-trigger" type="button" data-action="palette" aria-label="Search the course">' + icon("search") + '<span>Search</span><kbd>/</kbd></button>' +
          '<span class="streak-chip" id="streakChip" title="Days in a row with activity">' + icon("flame") + "<b>0</b></span>" +
          '<a class="ring-chip" id="ringChip" href="progress.html">' + ringSvg(0) + '<span id="progressPill">0 of 38 chunks done</span></a>' +
          '<button id="themeBtn" class="iconbtn" type="button" data-action="theme" aria-label="Change theme">' + icon("monitor") + "</button>" +
        "</div>" +
        '<div class="readbar" aria-hidden="true"><span id="readFill"></span></div>' +
      "</header>" +
      '<div class="layout">' +
        '<nav id="sidebar" class="sidebar" aria-label="Course map"></nav>' +
        '<main id="main" tabindex="-1"><div class="loading"><span class="spinner"></span>Loading the course</div></main>' +
      "</div>" +
      '<nav class="tabbar" aria-label="Main">' + navLinks("tab") + "</nav>" +
      '<div id="backdrop" class="backdrop" hidden></div>' +
      '<div id="toasts" class="toasts" role="status" aria-live="polite"></div>' +
      '<dialog id="palette" class="palette" aria-label="Search the course"><div class="pal-input">' + icon("search") +
        '<input id="palInput" type="text" placeholder="Search chunks, pages and actions" autocomplete="off" spellcheck="false" aria-controls="palList" aria-autocomplete="list">' +
        '<kbd>Esc</kbd></div><ul id="palList" class="pal-list" role="listbox" aria-label="Results"></ul>' +
        '<div class="pal-foot"><span><kbd>\u2191</kbd><kbd>\u2193</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>?</kbd> shortcuts</span></div></dialog>' +
      '<dialog id="help" class="help" aria-labelledby="helpTitle"><div class="help-head"><h2 id="helpTitle">Keyboard shortcuts</h2>' +
        '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Close">' + icon("x") + "</button></div>" +
        '<dl class="keys">' +
        [["/ or Ctrl K", "Search the course"], ["\u2190 \u2192", "Previous or next chunk"], ["F", "Focus mode on a chunk"], ["R", "Start a review session"],
          ["T", "Switch theme"], ["G then H", "Go home"], ["?", "Show this list"], ["Esc", "Close a dialog or menu"]]
          .map(function (k) { return "<div><dt>" + k[0].split(" ").map(function (p) { return p === "or" || p === "then" ? "<i>" + p + "</i>" : "<kbd>" + esc(p) + "</kbd>"; }).join(" ") + "</dt><dd>" + k[1] + "</dd></div>"; }).join("") +
        "</dl></dialog>";
    applyTheme();
  }

  function sidebarHtml() {
    var cur = PAGE === "chunk" ? currentChunkId() : "";
    var resume = resumeChunk();
    var h = ['<div class="side-summary"><div class="side-sum-top"><span>Course progress</span><b id="sidePct">0%</b></div><div class="bar"><span id="sideBar"></span></div></div>'];
    h.push('<div class="side-nav">' + navLinks("side-link") + "</div>");
    h.push('<div class="side-title">Modules</div><div class="side-modules">');
    course.modules.forEach(function (m) {
      var list = chunksIn(m.id);
      var open = list.some(function (c) { return c.id === cur; }) || (!cur && resume && resume.mod === m.id);
      h.push('<details class="side-mod" data-side-mod="' + esc(m.id) + '"' + modStyle(m.id) + (open ? " open" : "") + ">");
      h.push('<summary><span class="mod-num">' + esc(modNum(m)) + '</span><span class="mod-name">' + esc(modName(m)) +
        '</span><span class="mod-count" data-mod-count="' + esc(m.id) + '"></span>' + icon("chevronDown", "caret") + "</summary>");
      h.push('<ol class="side-chunks">');
      list.forEach(function (c) {
        h.push('<li><a class="side-chunk' + (c.id === cur ? " active" : "") + '" href="' + esc(chunkHref(c.id)) + '" data-side-chunk="' + esc(c.id) + '"' +
          (c.id === cur ? ' aria-current="page"' : "") + '><span class="st" aria-hidden="true"></span><span class="cid">' + esc(c.id) + '</span><span class="ct">' + esc(c.title) + "</span></a></li>");
      });
      h.push('</ol><a class="side-mod-link" href="index.html#module-' + esc(m.id) + '">Module overview</a></details>');
    });
    h.push("</div>");
    return h.join("");
  }
  function statusIcon(st, pct) {
    if (st === "done") return icon("check");
    if (st === "active") return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".25"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.4" pathLength="100" stroke-dasharray="' + Math.max(8, pct) + ' 100" transform="rotate(-90 12 12)" stroke-linecap="round"/></svg>';
    return "";
  }
  function refreshChrome() {
    if (!course) return;
    var done = doneCount(), total = chunks.length, pct = total ? Math.round(done / total * 100) : 0;
    var pill = $("#progressPill");
    if (pill) pill.textContent = done + " of " + total + " chunks done";
    var ring = $("#ringChip");
    if (ring) {
      ring.querySelector(".ring-fg").setAttribute("stroke-dasharray", pct + " 100");
      ring.setAttribute("aria-label", "Progress: " + done + " of " + total + " chunks done");
      ring.setAttribute("title", pct + "% of the course done");
    }
    var sk = streak(), chip = $("#streakChip");
    if (chip) {
      chip.querySelector("b").textContent = sk;
      chip.classList.toggle("is-hot", sk > 0 && !!state.activity[dayKey()]);
      chip.setAttribute("title", sk ? plural(sk, "day") + " in a row" + (state.activity[dayKey()] ? "" : ". Do something today to keep it going") : "Start a streak: finish a step today");
    }
    var due = dueCards().length;
    $$("[data-due-badge]").forEach(function (b) { b.hidden = !due; b.textContent = due > 99 ? "99+" : String(due); });
    var sp = $("#sidePct"); if (sp) sp.textContent = pct + "%";
    var sb = $("#sideBar"); if (sb) sb.style.width = pct + "%";
    $$("[data-side-chunk]").forEach(function (a) {
      var c = byId[a.getAttribute("data-side-chunk")]; if (!c) return;
      var st = status(c);
      a.classList.toggle("is-done", st === "done");
      a.classList.toggle("is-active", st === "active");
      a.querySelector(".st").innerHTML = statusIcon(st, stepsDone(c) / STEPS.length * 100);
    });
    $$("[data-mod-count]").forEach(function (el) {
      var list = chunksIn(el.getAttribute("data-mod-count"));
      var d = list.filter(function (c) { return isDone(c.id); }).length;
      el.textContent = d + "/" + list.length;
      el.classList.toggle("is-complete", d === list.length);
    });
  }

  /* ---------- theme ---------- */
  function applyTheme() {
    var t = state.prefs.theme || "system";
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    var b = $("#themeBtn");
    if (b) {
      b.innerHTML = icon(t === "dark" ? "moon" : t === "light" ? "sun" : "monitor");
      b.setAttribute("aria-label", "Theme: " + t + ". Click to change");
      b.setAttribute("title", "Theme: " + t);
    }
  }
  function cycleTheme() {
    var order = ["system", "light", "dark"];
    var t = state.prefs.theme || "system";
    state.prefs.theme = order[(order.indexOf(t) + 1) % order.length];
    save();
    applyTheme();
    toast("Theme: " + state.prefs.theme);
  }

  /* ---------- toasts and confetti ---------- */
  function toast(msg, kind) {
    var box = $("#toasts"); if (!box) return;
    var t = document.createElement("div");
    t.className = "toast" + (kind ? " toast-" + kind : "");
    t.innerHTML = icon(kind === "win" ? "sparkles" : "check") + "<span>" + esc(msg) + "</span>";
    box.appendChild(t);
    setTimeout(function () { t.classList.add("out"); }, 2600);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);
  }
  function confetti() {
    if (reducedMotion() || !document.body.appendChild) return;
    var cv = document.createElement("canvas");
    cv.className = "confetti";
    var W = cv.width = window.innerWidth, H = cv.height = window.innerHeight;
    document.body.appendChild(cv);
    var ctx = cv.getContext && cv.getContext("2d");
    if (!ctx) { cv.remove(); return; }
    var colors = ["#6d5efc", "#22c55e", "#f59e0b", "#ec4899", "#06b6d4", "#f97316"];
    var parts = [];
    for (var i = 0; i < 140; i++) {
      parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
        r: Math.random() * 6 + 4, c: colors[i % colors.length], a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3 });
    }
    var start = performance.now();
    (function frame(t) {
      var el = t - start;
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.max(0, 1 - el / 2200);
        ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      });
      if (el < 2200) requestAnimationFrame(frame); else cv.remove();
    })(start);
  }

  /* ---------- shared bits ---------- */
  function statTile(iconName, value, label, extra, cls) {
    return '<div class="stat ' + (cls || "") + '">' + icon(iconName) + '<div><b>' + value + "</b><span>" + label + "</span>" + (extra || "") + "</div></div>";
  }
  function chunkRow(c) {
    var st = status(c), pct = stepsDone(c) / STEPS.length * 100;
    return '<li><a class="crow is-' + st + '" href="' + esc(chunkHref(c.id)) + '" data-row-chunk="' + esc(c.id) + '">' +
      '<span class="st" aria-hidden="true">' + statusIcon(st, pct) + "</span>" +
      '<span class="tick" data-tick="chunk-' + esc(c.id) + '">' + (st === "done" ? "\u2713" : "") + "</span>" +
      '<span class="cid">' + esc(c.id) + "</span>" +
      '<span class="ctitle">' + esc(c.title) + "</span>" +
      '<span class="cmeta">' + approachChip(c) + '<span class="ctime">' + icon("clock") + esc(c.time) + "</span></span>" +
      '<span class="sr-only">' + (st === "done" ? ", done" : st === "active" ? ", in progress" : "") + "</span>" +
      "</a></li>";
  }
  function gateRows(id) {
    var h = "";
    course.gates.filter(function (g) { return g.after === id; }).forEach(function (g) {
      var ms = /^m\dgate$/.test(g.id);
      h += '<li class="gate-row' + (ms ? " is-milestone" : "") + '"><a href="' + esc(chunkHref(id, "gate-" + g.id)) + '">' + icon(ms ? "trophy" : "flag") + "<span>" + esc(g.heading) + "</span></a></li>";
    });
    return h;
  }
  function moduleBar(m) {
    return '<div class="segbar">' + chunksIn(m.id).map(function (c) {
      var st = status(c);
      return '<span class="seg is-' + st + '" title="' + esc(c.id + " " + c.title) + '"></span>';
    }).join("") + "</div>";
  }

  /* ---------- home ---------- */
  function loopDiagram() {
    var steps = [
      ["book", "Learn", "Explanations, worked examples and code, written for this course."],
      ["bulb", "Recall", "Answer from memory before you peek. Then grade yourself honestly."],
      ["git", "Build", "Commit notes and code to your own agents-learning repo."],
      ["shield", "Review", "Your reviewer agent questions you. You explain, it never does the work."]
    ];
    return '<div class="loop"><ol class="loop-steps">' + steps.map(function (s, i) {
      return '<li style="--i:' + i + '"><span class="loop-ico">' + icon(s[0]) + '</span><b>' + s[1] + "</b><span>" + s[2] + "</span></li>";
    }).join("") + '</ol><p class="loop-back">' + icon("repeat") + "Then your recall questions come back at about 1, 7 and 21 days, mixed across modules.</p></div>";
  }
  function weekInfo() {
    if (!state.startDate || !course.weeks) return null;
    var n = Math.floor(daysBetween(state.startDate, dayKey()) / 7) + 1;
    var total = course.weeks.length;
    var idx = Math.max(1, Math.min(n, total));
    var expected = [];
    course.weeks.slice(0, n > total ? total : idx - 1).forEach(function (w) { expected = expected.concat(weekChunks(w)); });
    var behind = expected.filter(function (id) { return !isDone(id); });
    return { n: n, idx: idx, total: total, week: course.weeks[idx - 1], ids: weekChunks(course.weeks[idx - 1]), behind: behind, before: n < 1, after: n > total };
  }
  function weekCard() {
    var w = weekInfo();
    if (!w) {
      return '<div class="card week-card is-empty">' + '<div class="card-head">' + icon("calendar") + "<h3>Plan your 12 weeks</h3></div>" +
        "<p>Pick a start date and you will see which chunks belong to this week, and whether you are on track. Plan on about 5 to 6 hours a week.</p>" +
        '<form class="inline-form" data-form="start"><label class="sr-only" for="startDate">Start date</label><input type="date" id="startDate" value="' + dayKey() + '" required>' +
        '<button class="btn btn-primary" type="submit">Set start date</button></form></div>';
    }
    var label = w.before ? "Starts " + fmtDay(state.startDate) : w.after ? "Past week " + w.total : "Week " + w.idx + " of " + w.total;
    var done = w.ids.filter(isDone).length;
    var flag = w.behind.length ?
      '<span class="pill pill-warn">' + icon("alert") + plural(w.behind.length, "chunk") + " behind</span>" :
      '<span class="pill pill-ok">' + icon("check") + "On track</span>";
    return '<div class="card week-card">' +
      '<div class="card-head">' + icon("calendar") + "<h3>" + esc(label) + "</h3>" + flag + "</div>" +
      '<ul class="week-list">' + w.ids.map(function (id) {
        var c = byId[id], st = status(c);
        return '<li><a class="wchip is-' + st + '" href="' + esc(chunkHref(id)) + '">' + '<span class="st">' + statusIcon(st, stepsDone(c) / STEPS.length * 100) + "</span>" + esc(id) + " " + esc(c.title) + "</a></li>";
      }).join("") + "</ul>" +
      '<p class="muted small">' + done + " of " + w.ids.length + " done this week. Review: " + esc(w.week[2]) + "." +
      (w.behind.length ? " Catch up first: reviews come before new material, and if a week slips, move the milestone weeks rather than skipping reviews." : "") + "</p>" +
      '<a class="link-more" href="progress.html#plan">See the whole plan' + icon("arrowRight") + "</a></div>";
  }
  function nextMilestone() {
    for (var i = 0; i < MILESTONES.length; i++) {
      var m = MILESTONES[i];
      if (!state.milestones[m.id]) {
        var order = course.chunkOrder, at = order.indexOf(m.chunk);
        var left = order.slice(0, at + 1).filter(function (id) { return !isDone(id); }).length;
        return { m: m, left: left };
      }
    }
    return null;
  }
  function renderHome() {
    document.title = course.title;
    var done = doneCount(), total = chunks.length, pct = Math.round(done / total * 100);
    var resume = resumeChunk(), sk = streak(), due = dueCards().length;
    var fresh = done === 0 && !chunks.some(function (c) { return status(c) === "active"; });
    var h = [];
    if (fresh) {
      h.push('<section class="hero" id="overview"><div class="hero-copy">' +
        '<p class="eyebrow">' + icon("sparkles") + "Self-paced course</p>" +
        "<h1>" + esc(course.title) + "</h1>" +
        '<p class="lead">A path through AI agents for people who already ship code with them. Short chunks you actually finish, each with a build, a self-check and a review by your own agent.</p>' +
        '<p class="meta">' + esc(course.meta) + "</p>" +
        '<div class="hero-cta"><a class="btn btn-primary btn-lg" href="' + esc(chunkHref(chunks[0].id)) + '">' + icon("play") + "Start with " + esc(chunks[0].id + " " + chunks[0].title) + "</a>" +
        '<a class="btn btn-ghost btn-lg" href="guide.html#how-this-works">How this course works</a></div>' +
        '<ul class="hero-facts"><li><b>' + course.modules.length + "</b> modules</li><li><b>" + total + "</b> chunks</li><li><b>" + fmtMins(totalMins(chunks)).replace(/ \d+m$/, "") + "</b> of focused work</li><li><b>3</b> milestones</li></ul>" +
        "</div>" + '<div class="hero-art">' + loopDiagram() + "</div></section>");
    } else {
      var rpct = resume ? Math.round(stepsDone(resume) / STEPS.length * 100) : 100;
      h.push('<section class="welcome" id="overview"><div class="welcome-head"><p class="eyebrow">' + icon("sparkles") + (sk > 1 ? plural(sk, "day") + " in a row, keep it up" : "Welcome back") + "</p>" +
        "<h1>" + (resume ? "Pick up where you left off" : "You finished the course") + "</h1></div>");
      h.push('<div class="dash">');
      if (resume) {
        var m = moduleOf(resume.mod), step = firstOpenStep(resume);
        h.push('<a class="resume card"' + modStyle(resume.mod) + ' href="' + esc(chunkHref(resume.id, step === "learn" && !stepsDone(resume) ? "" : step)) + '" id="resumeCard">' +
          '<span class="resume-mod">' + esc(m.label) + "</span>" +
          '<span class="resume-title"><span class="id-badge">' + esc(resume.id) + "</span>" + esc(resume.title) + "</span>" +
          '<span class="resume-obj">' + esc(resume.objective) + "</span>" +
          '<span class="resume-steps">' + STEPS.map(function (s) { return '<span class="rs' + (stepDone(resume, s.id) ? " is-done" : s.id === step ? " is-next" : "") + '">' + icon(stepDone(resume, s.id) ? "check" : s.icon) + s.label + "</span>"; }).join("") + "</span>" +
          '<span class="resume-foot"><span class="btn btn-primary">' + (rpct ? "Continue: " + (STEPS.filter(function (s) { return s.id === step; })[0] || { label: "Finish" }).label : "Start chunk") + icon("arrowRight") + "</span>" +
          '<span class="muted">' + icon("clock") + esc(resume.time) + "</span></span></a>");
      } else {
        h.push('<div class="resume card is-complete"><span class="resume-title">' + icon("trophy") + "All " + total + " chunks done</span><span class=\"resume-obj\">Keep your knowledge fresh with spaced review, or revisit any chunk.</span></div>");
      }
      var nm = nextMilestone();
      h.push('<div class="tiles">' +
        '<a class="stat stat-ring" href="progress.html">' + ringSvg(pct, "ring-lg") + "<div><b>" + pct + "%</b><span>" + done + " of " + total + " chunks</span></div></a>" +
        statTile("flame", sk, plural(sk, "day").replace(/^\d+ /, "") + " streak", '<span class="week-dots">' + weekDots() + "</span>", "stat-streak" + (state.activity[dayKey()] ? " is-hot" : "")) +
        '<a class="stat stat-due' + (due ? " has-due" : "") + '" href="review.html">' + icon("cards") + "<div><b>" + due + "</b><span>" + (due === 1 ? "card" : "cards") + " to review</span>" +
        '<em>' + (due ? "Start review" : nextDueLabel()) + "</em></div></a>" +
        (nm ? '<a class="stat stat-ms" href="' + esc(chunkHref(nm.m.chunk)) + '">' + icon("trophy") + "<div><b>Milestone " + nm.m.n + "</b><span>" + esc(nm.m.title) + "</span><em>" + (nm.left ? plural(nm.left, "chunk") + " to go" : "Ready to claim") + "</em></div></a>" :
          statTile("trophy", "3 of 3", "milestones", "", "stat-ms")) +
        "</div>");
      h.push(weekCard());
      h.push("</div></section>");
    }
    h.push(pathHtml());
    h.push('<section class="block guide-teaser"><div class="teaser">' + icon("compass") + '<div><h2>New here, or want the why?</h2><p>The guide explains how each chunk works, how to set up your own reviewer agent, the research behind the method and the full resource list.</p></div><a class="btn btn-ghost" href="guide.html">Open the guide' + icon("arrowRight") + "</a></div></section>");
    h.push(footer());
    $("#main").innerHTML = h.join("");
    pageRefresh = function () { refreshHome(); };
  }
  function weekDots() {
    var out = "", k = addDays(dayKey(), -6);
    for (var i = 0; i < 7; i++) {
      out += '<i class="' + (state.activity[k] ? "on" : "") + (i === 6 ? " today" : "") + '" title="' + fmtDay(k) + '"></i>';
      k = addDays(k, 1);
    }
    return out;
  }
  function nextDueLabel() {
    var list = cardList();
    if (!list.length) return "Finish a chunk to add cards";
    var next = list.map(function (x) { return x.card.due; }).sort()[0];
    return "Next " + relDay(next);
  }
  function pathHtml() {
    var h = ['<section class="block path" id="contents"><div class="section-head"><h2>Your learning path</h2><p>Work through the modules in order. Every chunk has its own page; a tick means it is done.</p></div><ol class="modules">'];
    course.modules.forEach(function (m) {
      var list = chunksIn(m.id);
      var d = list.filter(function (c) { return isDone(c.id); }).length;
      var left = totalMins(list.filter(function (c) { return !isDone(c.id); }));
      var complete = d === list.length;
      h.push('<li class="module' + (complete ? " is-complete" : d ? " is-started" : "") + '" id="module-' + esc(m.id) + '"' + modStyle(m.id) + ' data-module="' + esc(m.id) + '">' +
        '<div class="module-rail"><span class="module-node">' + (complete ? icon("check") : esc(modNum(m))) + "</span></div>" +
        '<div class="module-card"><div class="module-head"><div><p class="module-kicker">Module ' + esc(modNum(m)) + "</p><h3>" + esc(modName(m)) + '</h3><p class="module-goal">' + esc(m.goal) + "</p></div>" +
        '<div class="module-stats"><b data-mod-done="' + esc(m.id) + '">' + d + "/" + list.length + "</b><span>" + (complete ? "complete" : fmtMins(left) + " left") + "</span></div></div>" +
        moduleBar(m) +
        '<ul class="contents">');
      list.forEach(function (c) { h.push(chunkRow(c) + gateRows(c.id)); });
      h.push("</ul></div></li>");
    });
    h.push("</ol></section>");
    return h.join("");
  }
  function refreshHome() {
    $$("[data-row-chunk]").forEach(function (a) {
      var c = byId[a.getAttribute("data-row-chunk")], st = status(c);
      a.className = "crow is-" + st;
      a.querySelector(".st").innerHTML = statusIcon(st, stepsDone(c) / STEPS.length * 100);
      a.querySelector(".tick").textContent = st === "done" ? "\u2713" : "";
    });
  }
  function footer() {
    return '<footer class="footer"><p>Put together for Scott on 18 Dec 2026. Explanations are written for this course; follow the go deeper links for the original sources.</p>' +
      '<p><a href="guide.html">Guide</a> \u00b7 <a href="progress.html">Your progress</a> \u00b7 <button class="linkbtn" type="button" data-action="help">Keyboard shortcuts</button></p></footer>';
  }

  /* ---------- chunk page ---------- */
  function currentChunkId() {
    var q = location.search.replace(/^\?/, "").split("&");
    for (var i = 0; i < q.length; i++) {
      var p = q[i].split("=");
      var k = p[0], v = p.slice(1).join("=");
      try { k = decodeURIComponent(k); v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { /* keep raw */ }
      if (k === "id") return v;
    }
    return "";
  }
  function neighbour(id, d) {
    var order = course.chunkOrder, i = order.indexOf(id);
    return i === -1 ? null : byId[order[i + d]] || null;
  }
  function pagerHtml(c) {
    var p = neighbour(c.id, -1), n = neighbour(c.id, 1);
    function link(x, rel, label) {
      if (!x) return '<span class="pager-gap"></span>';
      return '<a class="pager-link pager-' + rel + '" rel="' + rel + '" href="' + esc(chunkHref(x.id)) + '"' + modStyle(x.mod) + ">" +
        '<span class="pager-label">' + icon(rel === "prev" ? "arrowLeft" : "arrowRight") + label + "</span>" +
        '<span class="pager-title"><span class="sr-only">' + label + " </span>" + esc(x.id + " " + x.title) + "</span></a>";
    }
    return '<nav class="pager" aria-label="Nearby chunks">' + link(p, "prev", "Previous") + link(n, "next", "Next") + "</nav>";
  }
  function stepperHtml(c, cls) {
    return '<ol class="stepper ' + cls + '">' + STEPS.map(function (s, i) {
      var d = stepDone(c, s.id);
      return '<li><a href="#' + s.id + '" class="stp' + (d ? " is-done" : "") + '" data-stp="' + s.id + '"><span class="stp-dot">' + (d ? icon("check") : i + 1) + '</span><span class="stp-label">' + s.label + "</span></a></li>";
    }).join("") + "</ol>";
  }
  function stepHead(i) {
    var s = STEPS[i];
    return '<header class="step-head"><span class="step-ico">' + icon(s.icon) + '</span><div><p class="step-kicker">Step ' + (i + 1) + " of " + STEPS.length + '</p><h2>' + s.label + '</h2><p class="step-blurb">' + s.blurb + '</p></div><span class="step-state" data-step-state="' + s.id + '"></span></header>';
  }
  function splitTerm(text) {
    var m = String(text).match(/^([^:]{2,80}):\s+(.*)$/);
    return m ? '<code class="path">' + esc(m[1]) + "</code> " + esc(m[2]) : esc(text);
  }
  function renderChunk() {
    var id = currentChunkId();
    var c = byId[id] || null;
    if (!c) {
      document.title = "Chunk not found | " + course.title;
      $("#main").innerHTML = '<section class="empty">' + icon("compass") + "<h1>Chunk not found</h1><p>That chunk does not exist. Pick one from the course map.</p>" +
        '<a class="btn btn-primary" href="index.html">Back to the course</a></section>';
      return;
    }
    document.title = c.id + " " + c.title + " | " + course.title;
    var s = cw(c.id);
    if (!s.s) { s.s = "active"; s.started = dayKey(); }
    state.last = c.id;
    // When re-rendering because another tab saved, do not write back, or two open tabs would ping-pong forever.
    if (!syncing) { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

    var m = moduleOf(c.mod), a = APPROACHES[approachKey(c.approach)];
    var pre = prereqIds(c), missing = pre.filter(function (x) { return !isDone(x); });
    var h = [];
    h.push('<div class="chunk-layout"' + modStyle(c.mod) + '><article class="chunk" id="chunk-' + esc(c.id) + '" data-chunk="' + esc(c.id) + '">');
    h.push('<header class="chunk-hero">' +
      '<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html#contents">' + icon("arrowLeft") + "Back to contents</a><span>/</span><a href=\"index.html#module-" + esc(m.id) + '">' + esc(m.label) + "</a></nav>" +
      '<div class="hero-row"><span class="id-badge id-lg">' + esc(c.id) + "</span>" + approachChip(c) + '<span class="chip">' + icon("clock") + esc(c.time) + '</span><span class="chip chip-status" id="statusChip"></span></div>' +
      "<h1>" + esc(c.title) + "</h1>" +
      '<div class="objective"><span class="obj-ico">' + icon("target") + '</span><div><p class="eyebrow">By the end of this chunk</p><p>' + esc(c.objective) + "</p></div></div>" +
      '<div class="hero-grid">' +
        '<div class="mini-card prereq ' + (missing.length ? "is-warn" : "is-ok") + '"><p class="eyebrow">' + icon(missing.length ? "alert" : "check") + "Before you start</p><p>" + linkPrereq(c.prereq) + "</p>" +
          (pre.length ? (missing.length ? '<p class="small">Not done yet: ' + missing.slice(0, 6).map(function (x) { return '<a href="' + esc(chunkHref(x)) + '">' + esc(x) + "</a>"; }).join(", ") + (missing.length > 6 ? " and " + (missing.length - 6) + " more" : "") + ". You can still read ahead.</p>" : '<p class="small">All prerequisites done. You are ready.</p>') : "") + "</div>" +
        '<div class="mini-card method" style="--ah:' + a.hue + '"><p class="eyebrow">' + icon(a.icon) + "How you will learn</p><p><strong>" + esc(c.approach) + ".</strong> " + esc(c.why) + "</p></div>" +
      "</div>" +
      '<div class="hero-tools"><button class="btn btn-ghost btn-sm" type="button" data-action="focus" aria-pressed="false" id="focusBtn">' + icon("focus") + "Focus mode</button>" +
        '<span class="muted small">' + icon("keyboard") + "<kbd>\u2190</kbd> <kbd>\u2192</kbd> move between chunks</span></div>" +
      "</header>");
    h.push('<nav class="stepper-wrap" aria-label="Chunk steps">' + stepperHtml(c, "stepper-h") + "</nav>");

    // 1 Learn
    h.push('<section class="step" id="learn" data-step="learn">' + stepHead(0) + '<div class="prose">');
    (c.explain || []).forEach(function (p, i) { h.push("<p" + (i === 0 ? ' class="lead-p"' : "") + ">" + esc(p) + "</p>"); });
    h.push("</div>");
    if (c.concepts && c.concepts.length) {
      h.push('<div class="concepts"><p class="eyebrow">' + icon("sparkles") + "Key ideas</p><ul>" + c.concepts.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>");
    }
    (c.code || []).forEach(function (k) { h.push(codeCard(k.text, k.lang)); });
    if (c.example) h.push('<div class="callout callout-try">' + icon("play") + "<div><strong>Example</strong><p>" + esc(c.example) + "</p></div></div>");
    h.push('<div class="sentinel" data-sentinel="learn" aria-hidden="true"></div></section>');

    // 2 Recall
    h.push('<section class="step" id="recall" data-step="recall">' + stepHead(1));
    h.push('<div class="qcards">' + (c.quiz || []).map(function (qa, i) { return qcardHtml(c, qa, i, c.quiz.length); }).join("") + "</div>");
    h.push('<div class="step-foot"><button class="btn btn-ghost btn-sm" type="button" data-action="copy-answers">' + icon("copy") + "Copy my answers as Markdown</button>" +
      '<span class="muted small">Paste into <code>retrieval/' + esc(c.id) + '.md</code> in your repo.</span></div></section>');

    // 3 Build
    h.push('<section class="step" id="build" data-step="build">' + stepHead(2));
    h.push('<ul class="checklist">' + (c.repo || []).map(function (r, i) {
      return '<li><label class="check"><input type="checkbox" data-check="repo:' + i + '"' + (s.repo && s.repo[i] ? " checked" : "") + '><span class="box">' + icon("check") + '</span><span class="check-text">' + splitTerm(r) + "</span></label></li>";
    }).join("") + "</ul>");
    h.push('<p class="small muted">Then commit and push:</p>' + codeCard(c.commit, "bash") + "</section>");

    // 4 Check
    h.push('<section class="step" id="check" data-step="check">' + stepHead(3));
    h.push('<p class="small muted">Definition of done</p><ul class="checklist checklist-dod">' + (c.done || []).map(function (r, i) {
      return '<li><label class="check"><input type="checkbox" data-check="dod:' + i + '"' + (s.dod && s.dod[i] ? " checked" : "") + '><span class="box">' + icon("check") + '</span><span class="check-text">' + esc(r) + "</span></label></li>";
    }).join("") + "</ul></section>");

    // 5 Review
    h.push('<section class="step" id="review" data-step="review">' + stepHead(4));
    h.push("<p>Commit this chunk on a branch, then paste this prompt into your reviewer, such as Claude Code, Codex, Cursor or a pull request review agent. Answer its questions in your own words.</p>");
    h.push(codeCard(c.reviewPrompt, "text", "Reviewer prompt"));
    h.push('<label class="check check-big"><input type="checkbox" data-check="reviewed"' + (s.reviewed ? " checked" : "") + '><span class="box">' + icon("check") + '</span><span class="check-text"><strong>My reviewer gave a pass verdict.</strong> If you could not answer its questions, the chunk is not done yet.</span></label>');
    course.gates.filter(function (g) { return g.after === c.id; }).forEach(function (g) {
      var ms = /^m\dgate$/.test(g.id);
      h.push('<details class="gate' + (ms ? " is-milestone" : "") + '" id="gate-' + esc(g.id) + '"><summary>' + icon(ms ? "trophy" : "flag") + "<span><strong>" + esc(g.heading) + "</strong><small>Run this after finishing the last chunk, over the whole module or milestone.</small></span>" + icon("chevronDown", "caret") + "</summary>" + codeCard(g.prompt, "text", "Stage gate prompt") + "</details>");
    });
    if (c.deeper && c.deeper.length) {
      h.push('<div class="deeper"><p class="eyebrow">' + icon("external") + 'Go deeper</p><ul class="link-cards">' + c.deeper.map(function (d) {
        return '<li><a href="' + esc(d.href) + '" target="_blank" rel="noopener"><span>' + esc(d.title) + "</span>" + (d.note ? '<span class="note">' + esc(d.note) + "</span>" : "") + icon("external") + "</a></li>";
      }).join("") + "</ul></div>");
    }
    h.push("</section>");

    h.push('<section class="finish" id="finish" aria-live="polite"></section>');
    h.push(pagerHtml(c));
    h.push("</article>");
    h.push('<aside class="rail" aria-label="Chunk progress"><div class="rail-inner"><p class="eyebrow">This chunk</p>' + stepperHtml(c, "stepper-v") +
      '<div class="rail-progress"><div class="bar"><span id="railBar"></span></div><span id="railText"></span></div>' +
      '<a class="rail-link" href="#finish">' + icon("check") + "Finish</a></div></aside>");
    h.push("</div>");
    $("#main").innerHTML = h.join("");
    pageRefresh = function () { refreshChunk(c); };
    refreshChunk(c);
    watchChunk(c);
    if (state.prefs.focus) setFocus(true);
  }
  function qcardHtml(c, qa, i, n) {
    var s = cs(c.id), ans = (s.ans && s.ans[i]) || "", g = s.grade && s.grade[i];
    if (["got", "partly", "missed"].indexOf(g) === -1) g = undefined;
    var revealed = !!(g || (s.rev && s.rev[i]));
    return '<div class="qcard' + (revealed ? " is-revealed" : "") + (g ? " is-graded grade-" + g : "") + '" data-q="' + i + '">' +
      '<p class="qnum">Question ' + (i + 1) + " of " + n + "</p>" +
      '<p class="q">' + esc(qa.q) + "</p>" +
      '<label class="sr-only" for="ans-' + i + '">Your answer</label>' +
      '<textarea id="ans-' + i + '" data-ans="' + i + '" rows="3" placeholder="Answer from memory, in your own words">' + esc(ans) + "</textarea>" +
      '<div class="qactions"><button class="btn btn-soft" type="button" data-action="reveal" data-i="' + i + '">' + icon("eye") + "Reveal answer</button>" +
      '<span class="qhint" data-hint="' + i + '"></span></div>' +
      '<div class="qanswer"><p class="eyebrow">Model answer</p><p>' + esc(qa.a) + "</p>" +
      '<div class="grade" role="group" aria-label="How did you do?"><span>How did you do?</span>' +
      [["missed", "Missed it"], ["partly", "Partly"], ["got", "Nailed it"]].map(function (x) {
        return '<button type="button" class="gbtn g-' + x[0] + (g === x[0] ? " is-on" : "") + '" data-action="grade" data-i="' + i + '" data-grade="' + x[0] + '" aria-pressed="' + (g === x[0]) + '">' + x[1] + "</button>";
      }).join("") + "</div></div></div>";
  }
  function refreshChunk(c) {
    var s = cs(c.id), n = stepsDone(c), done = s.s === "done";
    STEPS.forEach(function (st) {
      var d = stepDone(c, st.id);
      $$('[data-stp="' + st.id + '"]').forEach(function (a) {
        a.classList.toggle("is-done", d);
        a.querySelector(".stp-dot").innerHTML = d ? icon("check") : String(STEPS.indexOf(st) + 1);
      });
      var tag = $('[data-step-state="' + st.id + '"]');
      if (tag) { tag.innerHTML = d ? icon("check") + "Done" : ""; tag.classList.toggle("is-done", d); }
    });
    var chip = $("#statusChip");
    if (chip) {
      chip.className = "chip chip-status is-" + (done ? "done" : "active");
      chip.innerHTML = done ? icon("check") + "Done " + (s.done ? fmtDay(s.done) : "") : n + " of " + STEPS.length + " steps";
    }
    var rb = $("#railBar"); if (rb) rb.style.width = (n / STEPS.length * 100) + "%";
    var rt = $("#railText"); if (rt) rt.textContent = done ? "Chunk complete" : n + " of " + STEPS.length + " steps done";
    var f = $("#finish"); if (f) f.innerHTML = finishHtml(c);
  }
  function finishHtml(c) {
    var s = cs(c.id), n = stepsDone(c), next = neighbour(c.id, 1);
    var ms = MILESTONES.filter(function (m) { return m.chunk === c.id; })[0];
    if (s.s === "done") {
      var cards = (c.quiz || []).length;
      return '<div class="finish-card is-done">' + '<div class="finish-badge">' + icon("check") + "</div>" +
        "<h2>Chunk " + esc(c.id) + " complete</h2>" +
        "<p>" + (s.done ? "Finished on " + fmtDay(s.done) + ". " : "") + (cards ? plural(cards, "recall card") + " joined your spaced review queue." : "") + "</p>" +
        (ms ? '<p class="ms-line">' + icon("trophy") + "Milestone " + ms.n + ": " + esc(ms.title) + (state.milestones[ms.id] ? " achieved" : "") + "</p>" : "") +
        '<div class="finish-actions">' +
        (next ? '<a class="btn btn-primary btn-lg" href="' + esc(chunkHref(next.id)) + '">Up next: ' + esc(next.id + " " + next.title) + icon("arrowRight") + "</a>" : '<a class="btn btn-primary btn-lg" href="progress.html">See your progress' + icon("arrowRight") + "</a>") +
        (dueCards().length ? '<a class="btn btn-ghost" href="review.html">' + icon("cards") + "Review " + plural(dueCards().length, "card") + "</a>" : "") +
        '<button class="linkbtn" type="button" data-action="uncomplete">Mark as not done</button></div></div>';
    }
    var left = STEPS.filter(function (st) { return !stepDone(c, st.id); });
    return '<div class="finish-card">' +
      '<div class="finish-steps">' + STEPS.map(function (st) { return '<span class="' + (stepDone(c, st.id) ? "is-done" : "") + '">' + icon(stepDone(c, st.id) ? "check" : st.icon) + st.label + "</span>"; }).join("") + "</div>" +
      "<h2>" + (left.length ? "Finish this chunk" : "Everything is ticked off") + "</h2>" +
      "<p>" + (left.length ? n + " of " + STEPS.length + " steps done. Still to do: " + left.map(function (x) { return '<a href="#' + x.id + '">' + x.label + "</a>"; }).join(", ") + ". Be honest: if you can not explain it yet, it is not done." :
        "Mark it complete to log it, add its questions to your review queue and keep your streak going.") + "</p>" +
      '<button class="btn btn-primary btn-lg' + (left.length ? " is-soft" : "") + '" type="button" data-action="complete" id="completeBtn">' + icon("check") + "Mark chunk " + esc(c.id) + " as done</button></div>";
  }
  function watchChunk(c) {
    if (!("IntersectionObserver" in window)) return;
    var sentinel = $('[data-sentinel="learn"]');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !(cs(c.id).seen && cs(c.id).seen.learn)) {
          var s = cw(c.id); s.seen = s.seen || {}; s.seen.learn = dayKey(); bump(); save();
        }
      });
    }, { rootMargin: "0px 0px -15% 0px" });
    if (sentinel) io.observe(sentinel);
    observers.push(io);
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.getAttribute("data-step");
        $$("[data-stp]").forEach(function (a) { a.classList.toggle("is-here", a.getAttribute("data-stp") === id); });
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    $$("[data-step]").forEach(function (el) { spy.observe(el); });
    observers.push(spy);
  }
  function completeChunk(c) {
    var s = cw(c.id);
    s.s = "done"; s.done = dayKey();
    ensureCards(c, addDays(dayKey(), 1));
    var ms = MILESTONES.filter(function (m) { return m.chunk === c.id; })[0];
    if (ms && !state.milestones[ms.id]) state.milestones[ms.id] = dayKey();
    bump();
    save();
    confetti();
    var d = doneCount();
    toast(ms ? "Milestone " + ms.n + " achieved!" : d === chunks.length ? "Course complete! Every chunk done." : "Chunk " + c.id + " done. " + d + " of " + chunks.length + ".", "win");
    var f = $("#finish");
    if (f && f.scrollIntoView) f.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  }
  function setFocus(on) {
    document.body.classList.toggle("focus-mode", on);
    var b = $("#focusBtn"); if (b) { b.setAttribute("aria-pressed", String(on)); b.lastChild.textContent = on ? "Exit focus" : "Focus mode"; }
  }
  function answersMarkdown(c) {
    var s = cs(c.id), lines = ["# " + c.id + " " + c.title + ": retrieval", "", "Answered from memory on " + dayKey() + ".", ""];
    (c.quiz || []).forEach(function (qa, i) {
      lines.push("## " + (i + 1) + ". " + qa.q, "", ((s.ans && s.ans[i]) || "_No answer yet._").trim(), "");
      if (s.grade && s.grade[i]) lines.push("Self-grade: " + ({ got: "nailed it", partly: "partly", missed: "missed it" })[s.grade[i]], "");
    });
    return lines.join("\n");
  }

  /* ---------- review page ---------- */
  var session = null;
  function renderReview() {
    document.title = "Spaced review | " + course.title;
    var all = cardList(), due = dueCards(), t = dayKey();
    var mastered = all.filter(function (x) { return x.card.box >= MASTERED_BOX; }).length;
    var h = ['<section class="page-head"><p class="eyebrow">' + icon("repeat") + "Spaced review</p><h1>Review</h1>" +
      '<p class="lead">Each question you finish comes back at about 1, 7 and 21 days. Cards are mixed across chunks on purpose: choosing the right idea is half the skill.</p></section>'];
    h.push('<div class="tiles tiles-4">' + statTile("cards", due.length, "due now", "", due.length ? "has-due" : "") +
      statTile("repeat", all.length - mastered, "learning") + statTile("trophy", mastered, "mastered", "<em>Survived 21 days</em>") + statTile("layers", all.length, "cards in total") + "</div>");
    h.push('<section class="block review-stage" id="stage"></section>');
    // forecast
    var days = [];
    for (var i = 0; i < 14; i++) {
      var k = addDays(t, i);
      days.push({ k: k, n: all.filter(function (x) { return i === 0 ? x.card.due <= k : x.card.due === k; }).length });
    }
    var max = Math.max.apply(null, days.map(function (d) { return d.n; }).concat([1]));
    h.push('<section class="block"><div class="section-head"><h2>Next two weeks</h2><p>How many cards come due each day.</p></div><div class="forecast">' + days.map(function (d, i) {
      return '<div class="fc"><span class="fc-bar" style="height:' + Math.round(d.n / max * 100) + '%" title="' + plural(d.n, "card") + '"></span><b>' + (d.n || "") + "</b><small>" + (i === 0 ? "Today" : fmtDay(d.k).split(" ")[0]) + "</small></div>";
    }).join("") + "</div></section>");
    h.push(footer());
    $("#main").innerHTML = h.join("");
    session = null;
    stageIdle();
    pageRefresh = function () {};
  }
  function stageIdle() {
    var due = dueCards(), all = cardList(), stage = $("#stage");
    if (due.length) {
      stage.innerHTML = '<div class="stage-card stage-start">' + icon("cards", "big") + "<h2>" + plural(due.length, "card") + " ready</h2>" +
        "<p>About " + Math.max(1, Math.round(due.length * 1.2)) + " minutes. Type your answer before you reveal: guessing wrong still helps.</p>" +
        '<button class="btn btn-primary btn-lg" type="button" data-action="start-review">' + icon("play") + "Start review</button></div>";
    } else {
      var next = all.map(function (x) { return x.card.due; }).sort()[0];
      stage.innerHTML = '<div class="stage-card stage-empty">' + icon("sparkles", "big") + "<h2>" + (all.length ? "All caught up" : "No cards yet") + "</h2>" +
        "<p>" + (all.length ? "Nothing is due. Your next review is " + relDay(next) + "." : "Finish a chunk and its self-check questions join your review queue, due the next day.") + "</p>" +
        '<button class="btn btn-ghost" type="button" data-action="practice">' + icon("shuffle") + "Practise a mixed set anyway</button></div>";
    }
  }
  function startSession(list, practice) {
    if (!list.length) return;
    session = { list: interleave(list).slice(0, practice ? 10 : 50), i: 0, practice: practice, tally: { got: 0, partly: 0, missed: 0 } };
    showCard();
  }
  function practiceSet() {
    var done = chunks.filter(function (c) { return isDone(c.id); });
    var src = done.length ? done : chunks.filter(function (c) { return status(c) === "active"; });
    if (!src.length) src = chunks.slice(0, 4);
    var list = [];
    src.forEach(function (c) { (c.quiz || []).forEach(function (q, i) { list.push({ key: cardKey(c.id, i), chunk: c, i: i, q: q, card: state.cards[cardKey(c.id, i)] || null }); }); });
    return list;
  }
  function showCard() {
    var stage = $("#stage"), x = session.list[session.i];
    if (!x) return showSummary();
    var n = session.list.length, m = moduleOf(x.chunk.mod);
    var card = x.card || { box: 0 };
    stage.innerHTML = '<div class="session"><div class="session-top"><span>' + (session.practice ? "Practice" : "Review") + " \u00b7 card " + (session.i + 1) + " of " + n + "</span>" +
      '<button class="linkbtn" type="button" data-action="end-review">End session</button></div>' +
      '<div class="bar"><span style="width:' + (session.i / n * 100) + '%"></span></div>' +
      '<div class="qcard qcard-review"' + modStyle(x.chunk.mod) + ' data-q="r">' +
      '<p class="qnum"><span class="mod-dot"></span>' + esc(m.label) + ' \u00b7 <a href="' + esc(chunkHref(x.chunk.id)) + '">' + esc(x.chunk.id + " " + x.chunk.title) + "</a></p>" +
      '<p class="q">' + esc(x.q.q) + "</p>" +
      '<label class="sr-only" for="ans-r">Your answer</label><textarea id="ans-r" rows="3" placeholder="Answer from memory before you reveal"></textarea>' +
      '<div class="qactions"><button class="btn btn-soft" type="button" data-action="review-reveal">' + icon("eye") + "Reveal answer</button><span class=\"muted small\">or press <kbd>Space</kbd> outside the box</span></div>" +
      '<div class="qanswer"><p class="eyebrow">Model answer</p><p>' + esc(x.q.a) + "</p>" +
      '<div class="grade" role="group" aria-label="How did you do?"><span>How did you do?</span>' +
      [["missed", "Missed it", "1"], ["partly", "Partly", "2"], ["got", "Nailed it", "3"]].map(function (g) {
        var ni = nextInterval(card, g[0]);
        return '<button type="button" class="gbtn g-' + g[0] + '" data-action="review-grade" data-grade="' + g[0] + '"><span>' + g[1] + "</span><small>" + (session.practice && !x.card ? "practice" : "again " + (ni.days === 1 ? "tomorrow" : "in " + ni.days + " days")) + "</small><kbd>" + g[2] + "</kbd></button>";
      }).join("") + "</div></div></div></div>";
    var ta = $("#ans-r"); if (ta && ta.focus) ta.focus();
  }
  function revealReview() {
    var q = $(".qcard-review");
    if (q && !q.classList.contains("is-revealed")) { q.classList.add("is-revealed"); var b = q.querySelector(".g-partly"); if (b && b.focus) b.focus(); }
  }
  function gradeReview(grade) {
    var x = session.list[session.i];
    if (!x) return;
    session.tally[grade]++;
    if (x.card) gradeCard(x.key, grade); else bump();
    session.i++;
    save();
    showCard();
  }
  function showSummary() {
    var t = session.tally, total = t.got + t.partly + t.missed;
    $("#stage").innerHTML = '<div class="stage-card stage-done">' + icon("trophy", "big") + "<h2>Session complete</h2>" +
      "<p>" + plural(total, "card") + " reviewed. " + (t.missed ? "The ones you missed come back tomorrow." : "Strong recall.") + "</p>" +
      '<div class="tally"><span class="g-got"><b>' + t.got + '</b>Nailed it</span><span class="g-partly"><b>' + t.partly + '</b>Partly</span><span class="g-missed"><b>' + t.missed + "</b>Missed</span></div>" +
      '<div class="finish-actions"><a class="btn btn-primary" href="index.html">Back home' + icon("arrowRight") + "</a>" +
      (dueCards().length ? '<button class="btn btn-ghost" type="button" data-action="start-review">Review ' + plural(dueCards().length, "more card") + "</button>" : "") + "</div></div>";
    session = null;
    confetti();
  }

  /* ---------- progress page ---------- */
  function renderProgress() {
    document.title = "Your progress | " + course.title;
    var done = doneCount(), total = chunks.length, pct = Math.round(done / total * 100);
    var hours = totalMins(chunks.filter(function (c) { return isDone(c.id); }));
    var all = cardList(), mastered = all.filter(function (x) { return x.card.box >= MASTERED_BOX; }).length;
    var h = ['<section class="page-head" id="progress"><p class="eyebrow">' + icon("chart") + "Accountability</p><h1>Progress tracker</h1>" +
      '<p class="lead">A visible record keeps you going. Progress is saved in this browser only, so export a copy now and then.</p></section>'];
    h.push('<div class="tiles tiles-4">' +
      '<div class="stat stat-ring">' + ringSvg(pct, "ring-lg") + '<div><b id="progressText">' + done + " of " + total + " chunks done</b><span>" + pct + "% of the course</span></div></div>" +
      statTile("clock", fmtMins(hours), "of planned work done") +
      statTile("flame", streak(), "day streak", "<em>Longest: " + plural(longestStreak(), "day") + "</em>") +
      statTile("trophy", mastered + "/" + all.length, "cards mastered") + "</div>");
    h.push('<section class="block"><div class="section-head"><h2>Activity</h2><p>Every step, check and review counts. Darker means more.</p></div>' + heatmap() + "</section>");
    h.push('<section class="block" id="milestones"><div class="section-head"><h2>Milestones</h2><p>Each one is a real repo you can explain in 10 minutes.</p></div><div class="ms-grid">' +
      MILESTONES.map(function (m) {
        var on = !!state.milestones[m.id];
        return '<label class="ms-card' + (on ? " is-on" : "") + '"><input type="checkbox" data-check="milestone:' + m.id + '" data-progress="' + m.id + '"' + (on ? " checked" : "") + ">" +
          '<span class="ms-ico">' + icon("trophy") + '</span><span class="ms-body"><b>Milestone ' + m.n + ": " + esc(m.title) + "</b><span>" + esc(m.text) + '</span><a href="' + esc(chunkHref(m.chunk)) + '">Chunk ' + esc(m.chunk) + "</a></span>" +
          '<span class="ms-state">' + (on ? "Achieved " + fmtDay(state.milestones[m.id]) : "Not yet") + "</span></label>";
      }).join("") + "</div></section>");
    h.push('<section class="block" id="modules"><div class="section-head"><h2>By module</h2></div><ul class="mod-bars">' + course.modules.map(function (m) {
      var list = chunksIn(m.id), d = list.filter(function (c) { return isDone(c.id); }).length;
      return '<li' + modStyle(m.id) + '><a href="index.html#module-' + esc(m.id) + '"><span class="mb-name">' + esc(m.label) + '</span><span class="mb-bar"><span style="width:' + Math.round(d / list.length * 100) + '%"></span></span><span class="mb-n">' + d + "/" + list.length + "</span></a></li>";
    }).join("") + "</ul></section>");
    h.push(planHtml());
    h.push('<section class="block" id="data"><div class="section-head"><h2>Your data</h2><p>Move your progress to another browser, or start again.</p></div><div class="data-actions">' +
      '<button class="btn btn-ghost" type="button" data-action="export">' + icon("download") + "Export progress</button>" +
      '<label class="btn btn-ghost">' + icon("upload") + 'Import progress<input type="file" accept="application/json,.json" id="importFile" class="sr-only"></label>' +
      '<button class="btn btn-danger" type="button" data-action="reset" id="resetProgress">' + icon("reset") + "Reset progress</button></div></section>");
    h.push(footer());
    $("#main").innerHTML = h.join("");
    pageRefresh = function () {};
  }
  function heatmap() {
    var weeks = 18, end = dayKey(), d = parseDay(end);
    var start = addDays(end, -((weeks - 1) * 7 + d.getDay()));
    var max = Math.max.apply(null, Object.keys(state.activity).map(function (k) { return state.activity[k]; }).concat([1]));
    var h = '<div class="heatmap" role="img" aria-label="Activity over the last ' + weeks + ' weeks">';
    var k = start;
    for (var w = 0; w < weeks; w++) {
      h += '<div class="hm-col">';
      for (var i = 0; i < 7; i++) {
        var n = Math.floor(Number(state.activity[k])) || 0, future = k > end;
        var lvl = n ? Math.min(4, Math.ceil(n / max * 4)) : 0;
        h += '<span class="hm l' + lvl + (future ? " future" : "") + (k === end ? " today" : "") + '" title="' + (future ? "" : plural(n, "action") + " on " + fmtDay(k)) + '"></span>';
        k = addDays(k, 1);
      }
      h += "</div>";
    }
    return h + '</div><div class="hm-legend"><span>Less</span><i class="hm l0"></i><i class="hm l1"></i><i class="hm l2"></i><i class="hm l3"></i><i class="hm l4"></i><span>More</span></div>';
  }
  function planHtml() {
    var w = weekInfo();
    var h = ['<section class="block" id="plan"><div class="section-head"><h2>Suggested 12 week schedule</h2><p>Plan on about 5 to 6 hours a week. Reviews come before new material. If a week slips, move the milestone weeks rather than skipping reviews.</p></div>'];
    h.push('<form class="inline-form" data-form="start"><label for="startDate">Your start date</label><input type="date" id="startDate" value="' + esc(state.startDate || dayKey()) + '" required>' +
      '<button class="btn btn-soft" type="submit">' + (state.startDate ? "Update" : "Set start date") + "</button>" +
      (state.startDate ? '<button class="linkbtn" type="button" data-action="clear-start">Clear</button>' : "") + "</form>");
    h.push('<ol class="plan">');
    course.weeks.forEach(function (wk, i) {
      var ids = weekChunks(wk), d = ids.filter(isDone).length, cur = w && !w.before && !w.after && w.idx === i + 1;
      var dates = state.startDate ? fmtDay(addDays(state.startDate, i * 7)) : "";
      h.push('<li class="plan-week' + (cur ? " is-current" : "") + (ids.length && d === ids.length ? " is-done" : "") + '"><div class="pw-head"><b>Week ' + esc(wk[0]) + "</b>" + (dates ? "<small>" + dates + "</small>" : "") + (cur ? '<span class="pill pill-accent">This week</span>' : "") + "</div>" +
        '<div class="pw-chunks">' + ids.map(function (id) { var c = byId[id], st = status(c); return '<a class="wchip is-' + st + '" href="' + esc(chunkHref(id)) + '" title="' + esc(c.title) + '"><span class="st">' + statusIcon(st, stepsDone(c) / STEPS.length * 100) + "</span>" + esc(id) + "</a>"; }).join("") + "</div>" +
        '<p class="pw-review">' + icon("repeat") + esc(wk[2]) + "</p></li>");
    });
    h.push("</ol></section>");
    return h.join("");
  }
  function exportProgress() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "agency-progress-" + dayKey() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    toast("Progress exported");
  }
  function importProgress(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var data = JSON.parse(r.result), next = null;
        if (data && typeof data === "object" && !Array.isArray(data)) {
          if (data.v === 2 && data.chunks && typeof data.chunks === "object") next = normalise(data);
          else {
            var keys = Object.keys(data);
            if (keys.length && keys.every(function (k) { return /^(chunk|milestone)-[\w.]+$/.test(k) && typeof data[k] === "boolean"; })) next = fromV1(data);
          }
        }
        if (!next) { toast("That file is not a progress export", "err"); return; }
        var n = Object.keys(next.chunks).filter(function (id) { return next.chunks[id].s === "done"; }).length;
        if (!window.confirm("Replace the progress in this browser with the imported file (" + plural(n, "chunk") + " done)? This can not be undone.")) return;
        state = next;
        save();
        toast("Progress imported");
        route();
      } catch (e) { toast("That file is not a progress export", "err"); }
    };
    r.readAsText(file);
    var input = $("#importFile"); if (input) input.value = "";
  }

  /* ---------- guide page ---------- */
  function renderGuide() {
    document.title = "Guide | " + course.title;
    var toc = [["how-this-works", "How this works"], ["reviewer", "Using your own agentic reviewer"], ["how-this-teaches", "How this course teaches"], ["learning-repo", "Your GitHub learning repo"],
      ["schedule", "12 week schedule"], ["post-resources", "Resources from the post"], ["learning-sources", "Sources on learning"]];
    var h = ['<section class="page-head" id="overview"><p class="eyebrow">' + icon("compass") + "Guide</p><h1>" + esc(course.title) + '</h1><p class="lead">' + esc(course.meta) + "</p></section>"];
    h.push('<nav class="toc" aria-label="On this page"><p class="eyebrow">On this page</p><ol>' + toc.map(function (t) { return '<li><a href="#' + t[0] + '">' + esc(t[1]) + "</a></li>"; }).join("") + "</ol></nav>");
    h.push('<div class="guide prose-wide">');

    h.push('<section class="block" id="how-this-works"><h2>How this works</h2>');
    h.push("<p>This is a self-contained path through AI agents and agentic systems, pitched for someone who already ships code with agents. Each chunk teaches the core ideas here, with explanations, examples and code. The source links are there if you want to go deeper.</p>");
    h.push("<p>Work through the chunks in order. Every chunk says what to learn, what you need first, how long it takes, which learning approach it uses, what to commit to your GitHub repo, and how to know you are done. Each one walks you through the same five steps:</p>");
    h.push('<ol class="five">' + STEPS.map(function (s, i) { return '<li><span class="step-ico">' + icon(s.icon) + "</span><b>" + (i + 1) + ". " + s.label + "</b><span>" + s.blurb + "</span></li>"; }).join("") + "</ol>");
    h.push(loopDiagram());
    h.push('<div class="callout">' + icon("message") + "<div><strong>Borrow Stanford's check</strong><p>Stanford lets students use AI to write code, then gives them 10 minutes to explain their design decisions and trade-offs. The milestones do the same. If you can not explain why, you have not learned it yet.</p></div></div></section>");

    h.push('<section class="block" id="reviewer"><h2>Using your own agentic reviewer</h2>');
    h.push("<p>You can complete this course with your own reviewer agent, such as Claude Code, Codex, Cursor, Grok or a GitHub pull request review agent. The reviewer checks your work against each chunk's definition of done and questions your understanding. It never does the work for you.</p>");
    var steps = [
      ["Commit the chunk on a branch", "For example git checkout -b chunk-2.2, then add the chunk's files and commit."],
      ["Open a pull request, or run the reviewer locally", "gh pr create --fill opens a PR your review agent can comment on. Or point a local agent at the branch."],
      ["Paste the chunk's reviewer prompt", "Each chunk has one in its Review step. It names the files, the definition of done and the learning approach."],
      ["Answer its questions, fix what is flagged, then merge", "Commit your fixes on the same branch, ask for a re-review if needed, and merge when the verdict is pass."]
    ];
    h.push('<ol class="timeline">' + steps.map(function (s) { return "<li><strong>" + esc(s[0]) + "</strong><span>" + esc(s[1]) + "</span></li>"; }).join("") + "</ol>");
    h.push(codeCard("git checkout -b chunk-2.2\n# do the chunk, add its files\ngit add notes/2.2-faded.md exercises/2.2-faded retrieval/2.2.md\ngit commit -m \"2.2 faded example\"\ngit push -u origin chunk-2.2\ngh pr create --fill   # optional: review through a pull request\n# after a pass verdict\ngit checkout main && git merge chunk-2.2 && git push", "bash"));
    h.push("<p>Setup: in chunk 0.1, add REVIEWER.md to agents-learning with these standing instructions. Some tools read AGENTS.md instead, so copy the same text there or point your tool at REVIEWER.md.</p>");
    h.push(codeCard(course.reviewerMd, "markdown", "REVIEWER.md"));
    h.push('<div class="rules"><h3>Ground rules for honest review</h3><ul class="ticks">' + [
      "The reviewer must not write your answers or code. It asks questions, flags misconceptions and grades.",
      "Explain your work in your own words before the reviewer reveals anything.",
      "Grades are pass, needs work or fail, for each item in the definition of done, with reasons.",
      "For retrieval and review chunks, the reviewer quizzes you from memory rather than marking your notes.",
      "For projects and milestones, it does a code review plus a viva-style check of your design decisions."
    ].map(function (x) { return "<li>" + icon("check") + "<span>" + esc(x) + "</span></li>"; }).join("") + "</ul></div>");
    h.push('<div class="callout callout-warn">' + icon("alert") + "<div><strong>Watch the agent-reviewing-agent trap</strong><p>If an agent wrote the code and another agent reviews it, both can agree it is fine while you still can not explain it. The reviewer can check the code, but only you can show understanding. If you can not answer its questions, the chunk is not done.</p></div></div></section>");

    h.push('<section class="block" id="how-this-teaches"><h2>How this course teaches</h2><p>Every chunk names its method, shown as a coloured tag. Here is what each one is for and the research behind it.</p><div class="approach-grid">');
    Object.keys(APPROACHES).forEach(function (k) {
      var a = APPROACHES[k], list = chunks.filter(function (c) { return approachKey(c.approach) === k; });
      h.push('<div class="approach" style="--ah:' + a.hue + '"><div class="approach-head">' + icon(a.icon) + "<h3>" + esc(a.label) + "</h3></div>" +
        '<p class="approach-used"><b>Used for:</b> ' + esc(a.used) + "</p><p>" + esc(a.why) + "</p>" +
        (list.length ? '<p class="approach-chunks">' + list.map(function (c) { return '<a href="' + esc(chunkHref(c.id)) + '" title="' + esc(c.title) + '">' + esc(c.id) + "</a>"; }).join("") + "</p>" : "") + "</div>");
    });
    h.push("</div></section>");

    h.push('<section class="block" id="learning-repo"><h2>Your GitHub learning repo</h2>');
    h.push("<p>Chunk 0.1 sets up a private repo, agents-learning, with notes, exercises, retrieval, reflections and reviews folders and a README learning log. Every chunk lists the files to add and the commit commands. The three milestones go in separate repos: agents-milestone-1-harness, agents-milestone-2-evals and agents-milestone-3-capstone.</p>");
    h.push(codeCard("agents-learning/\n  README.md       learning log, one row per chunk\n  notes/          one file per chunk\n  exercises/      small code, one folder per chunk\n  retrieval/      self-check answers written from memory\n  reflections/    explain-it-back write-ups and milestone reviews\n  reviews/        spaced review answers and revisit.md", "text", "Repo layout"));
    h.push("</section>");

    h.push('<section class="block" id="schedule"><h2>Suggested 12 week schedule</h2><div class="tablewrap"><table><thead><tr><th>Week</th><th>Chunks</th><th>Review</th></tr></thead><tbody>' +
      course.weeks.map(function (w) { return "<tr><td>" + esc(w[0]) + "</td><td>" + esc(w[1]) + "</td><td>" + esc(w[2]) + "</td></tr>"; }).join("") +
      '</tbody></table></div><p>Plan on about 5 to 6 hours a week. Reviews come before new material. If a week slips, move the milestone weeks rather than skipping reviews. <a href="progress.html#plan">Set a start date</a> to track it week by week.</p></section>');

    h.push('<section class="block" id="post-resources"><h2>Every resource from the post</h2><p class="small muted">All 13 links resolved and checked on 18 Dec 2026</p><ol class="link-cards numbered">' +
      course.postResources.map(function (r) { return '<li><a href="' + esc(r.href) + '" target="_blank" rel="noopener"><span>' + esc(r.title) + '</span><span class="note">' + esc(r.by) + "</span>" + icon("external") + "</a></li>"; }).join("") + "</ol></section>");
    h.push('<section class="block" id="learning-sources"><h2>Sources on learning</h2><ul class="link-cards">' +
      course.learningSources.map(function (r) { return '<li><a href="' + esc(r.href) + '" target="_blank" rel="noopener"><span>' + esc(r.title) + '</span><span class="note">' + esc(r.date) + "</span>" + icon("external") + "</a></li>"; }).join("") + "</ul></section>");
    h.push("</div>");
    h.push(footer());
    $("#main").innerHTML = h.join("");
    pageRefresh = function () {};
  }

  /* ---------- command palette ---------- */
  var palItems = [], palSel = 0;
  function paletteSource() {
    var items = [];
    var r = resumeChunk();
    if (r) items.push({ group: "Continue", title: r.id + " " + r.title, sub: "Resume where you left off", href: chunkHref(r.id), icon: "play", hay: "resume continue " + r.title });
    var due = dueCards().length;
    items.push({ group: "Go to", title: "Home", sub: "Dashboard and learning path", href: "index.html", icon: "home", hay: "home dashboard path contents" });
    items.push({ group: "Go to", title: "Review", sub: due ? plural(due, "card") + " due" : "Spaced review", href: "review.html", icon: "cards", hay: "review spaced flashcards cards quiz" });
    items.push({ group: "Go to", title: "Progress", sub: "Activity, milestones and plan", href: "progress.html", icon: "chart", hay: "progress stats milestones heatmap plan export" });
    [["how-this-works", "How this works"], ["reviewer", "Using your own agentic reviewer"], ["how-this-teaches", "How this course teaches"], ["learning-repo", "Your GitHub learning repo"], ["schedule", "12 week schedule"], ["post-resources", "Resources from the post"], ["learning-sources", "Sources on learning"]].forEach(function (g) {
      items.push({ group: "Guide", title: g[1], sub: "Guide", href: "guide.html#" + g[0], icon: "compass", hay: "guide " + g[1] });
    });
    items.push({ group: "Actions", title: "Switch theme", sub: "System, light or dark", action: "theme", icon: "sun", hay: "theme dark light mode" });
    items.push({ group: "Actions", title: "Keyboard shortcuts", sub: "", action: "help", icon: "keyboard", hay: "keyboard shortcuts help keys" });
    if (PAGE === "chunk") items.push({ group: "Actions", title: "Toggle focus mode", sub: "Hide the course map", action: "focus", icon: "focus", hay: "focus mode zen distraction" });
    chunks.forEach(function (c) {
      var m = moduleOf(c.mod), st = status(c);
      items.push({ group: "Chunks", title: c.id + " " + c.title, sub: m.label + (st === "done" ? " \u00b7 done" : st === "active" ? " \u00b7 in progress" : ""), href: chunkHref(c.id), icon: st === "done" ? "check" : "book",
        hay: [c.id, c.title, c.objective, (c.concepts || []).join(" "), m.label, c.approach].join(" "), titleHay: c.id + " " + c.title, mod: c.mod });
    });
    return items;
  }
  function openPalette() {
    var d = $("#palette"); if (!d) return;
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }
    var input = $("#palInput"); input.value = ""; renderPalette(""); input.focus();
  }
  function renderPalette(q) {
    var src = paletteSource(), terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length) {
      src = src.map(function (it) {
        var hay = it.hay.toLowerCase(), th = (it.titleHay || it.title).toLowerCase(), score = 0;
        for (var i = 0; i < terms.length; i++) {
          if (hay.indexOf(terms[i]) === -1) return null;
          if (th.indexOf(terms[i]) !== -1) score += th.indexOf(terms[i]) === 0 ? 6 : 3; else score += 1;
        }
        if (it.group === "Chunks") score += 0.5;
        return { it: it, s: score };
      }).filter(Boolean).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.it; }).slice(0, 24);
    } else {
      src = src.filter(function (it) { return it.group !== "Chunks"; }).concat(src.filter(function (it) { return it.group === "Chunks"; }).slice(0, 6));
    }
    palItems = src; palSel = 0;
    var list = $("#palList"), h = "", lastGroup = "";
    if (!src.length) h = '<li class="pal-empty">No matches. Try a chunk number like 3.4, or a topic like memory.</li>';
    src.forEach(function (it, i) {
      if (it.group !== lastGroup && !terms.length) { h += '<li class="pal-group" role="presentation">' + esc(it.group) + "</li>"; lastGroup = it.group; }
      h += '<li role="option" id="pal-' + i + '" class="pal-item' + (i === 0 ? " is-sel" : "") + '" data-pal="' + i + '"' + (it.mod ? modStyle(it.mod) : "") + ">" + icon(it.icon) +
        '<span class="pal-text"><b>' + esc(it.title) + "</b>" + (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</span>" + icon("chevronRight", "pal-go") + "</li>";
    });
    list.innerHTML = h;
  }
  function movePal(d) {
    if (!palItems.length) return;
    palSel = (palSel + d + palItems.length) % palItems.length;
    $$(".pal-item").forEach(function (el) { el.classList.toggle("is-sel", Number(el.getAttribute("data-pal")) === palSel); });
    var el = $("#pal-" + palSel); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }
  function choosePal(i) {
    var it = palItems[i]; if (!it) return;
    closeDialogs();
    if (it.href) location.href = it.href;
    else runAction(it.action);
  }
  function closeDialogs() {
    $$("dialog").forEach(function (d) { if (d.open) { if (d.close) d.close(); else d.removeAttribute("open"); } });
  }
  function openHelp() { closeDialogs(); var d = $("#help"); if (d) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); } }

  /* ---------- menu ---------- */
  function setMenu(open) {
    var sb = $("#sidebar"), bd = $("#backdrop"), btn = $("#menuBtn");
    sb.classList.toggle("open", open);
    bd.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("menu-open", open);
  }

  /* ---------- events ---------- */
  function runAction(name, el) {
    var c = PAGE === "chunk" ? byId[currentChunkId()] : null;
    switch (name) {
      case "theme": cycleTheme(); break;
      case "palette": openPalette(); break;
      case "help": openHelp(); break;
      case "close-dialog": closeDialogs(); break;
      case "focus": state.prefs.focus = !document.body.classList.contains("focus-mode"); setFocus(state.prefs.focus); save(); break;
      case "copy": copyFrom(el); break;
      case "reveal": revealQ(c, Number(el.getAttribute("data-i"))); break;
      case "grade": {
        var i = Number(el.getAttribute("data-i")), s = cw(c.id);
        s.grade = s.grade || {}; s.grade[i] = el.getAttribute("data-grade"); bump(); save();
        var card = $('.qcard[data-q="' + i + '"]');
        card.className = "qcard is-revealed is-graded grade-" + s.grade[i];
        $$(".gbtn", card).forEach(function (b) { var on = b.getAttribute("data-grade") === s.grade[i]; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
        if (stepDone(c, "recall")) toast("Self-check done. Answers saved in this browser.");
        break;
      }
      case "copy-answers": writeClipboard(answersMarkdown(c), function () { toast("Answers copied as Markdown"); }); break;
      case "complete": completeChunk(c); break;
      case "uncomplete": { var st = cw(c.id); st.s = "active"; delete st.done; save(); toast("Marked as not done"); break; }
      case "start-review": startSession(dueCards(), false); break;
      case "practice": startSession(practiceSet(), true); break;
      case "end-review": if (session && session.i > 0) showSummary(); else { session = null; stageIdle(); } break;
      case "review-reveal": revealReview(); break;
      case "review-grade": gradeReview(el.getAttribute("data-grade")); break;
      case "export": exportProgress(); break;
      case "reset":
        if (window.confirm("Reset all progress, answers and review cards in this browser? This can not be undone.")) {
          var theme = state.prefs.theme; state = blank(); state.prefs.theme = theme; save(); route(); toast("Progress reset");
        }
        break;
      case "clear-start": state.startDate = null; save(); route(); break;
    }
  }
  function revealQ(c, i) {
    var card = $('.qcard[data-q="' + i + '"]'), ta = card.querySelector("textarea"), hint = card.querySelector(".qhint");
    if (!ta.value.trim() && !card.getAttribute("data-nudged")) {
      card.setAttribute("data-nudged", "1");
      hint.textContent = "Give it a go first. Even a wrong guess makes the answer stick better.";
      card.querySelector('[data-action="reveal"]').lastChild.textContent = "Reveal anyway";
      ta.focus();
      return;
    }
    var s = cw(c.id); s.rev = s.rev || {}; s.rev[i] = 1;
    card.classList.add("is-revealed"); hint.textContent = "";
    save();
  }
  function writeClipboard(text, done) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { /* ignore */ }
      document.body.removeChild(ta); done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  function copyFrom(btn) {
    var fig = btn.closest("figure"), code = fig && fig.querySelector("code");
    writeClipboard(code ? code.textContent : "", function () {
      btn.classList.add("is-copied"); btn.lastChild.textContent = "Copied";
      setTimeout(function () { btn.classList.remove("is-copied"); btn.lastChild.textContent = "Copy"; }, 1600);
    });
  }

  var gPending = false;
  function wire() {
    document.addEventListener("click", function (e) {
      var t = e.target;
      var act = t.closest && t.closest("[data-action]");
      if (act) { e.preventDefault(); runAction(act.getAttribute("data-action"), act); return; }
      var pi = t.closest && t.closest("[data-pal]");
      if (pi) { choosePal(Number(pi.getAttribute("data-pal"))); return; }
      if (t.closest && t.closest("#sidebar a")) setMenu(false);
      if (t.tagName === "DIALOG") closeDialogs();
    });
    document.addEventListener("change", function (e) {
      var t = e.target;
      if (t.id === "importFile" && t.files && t.files[0]) { importProgress(t.files[0]); return; }
      var key = t.getAttribute && t.getAttribute("data-check");
      if (!key) return;
      var p = key.split(":");
      if (p[0] === "milestone") {
        if (t.checked) state.milestones[p[1]] = dayKey(); else delete state.milestones[p[1]];
        bump(); save();
        var card = t.closest(".ms-card");
        if (card) { card.classList.toggle("is-on", t.checked); card.querySelector(".ms-state").textContent = t.checked ? "Achieved " + fmtDay(dayKey()) : "Not yet"; }
        if (t.checked) { confetti(); toast("Milestone achieved", "win"); }
        return;
      }
      var c = byId[currentChunkId()]; if (!c) return;
      var s = cw(c.id), before = stepsDone(c);
      if (p[0] === "reviewed") s.reviewed = t.checked;
      else { s[p[0]] = s[p[0]] || {}; s[p[0]][p[1]] = t.checked; if (!t.checked) delete s[p[0]][p[1]]; }
      bump(); save();
      if (stepsDone(c) > before && stepsDone(c) === STEPS.length && s.s !== "done") toast("All five steps done. Mark the chunk complete below.");
    });
    var timer = null;
    document.addEventListener("input", function (e) {
      var t = e.target;
      if (t.id === "palInput") { renderPalette(t.value); return; }
      var i = t.getAttribute && t.getAttribute("data-ans");
      if (i === null || i === undefined) return;
      var c = byId[currentChunkId()]; if (!c) return;
      var s = cw(c.id); s.ans = s.ans || {}; s.ans[i] = t.value;
      clearTimeout(timer);
      timer = setTimeout(function () { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (err) { /* ignore */ } }, 300);
    });
    document.addEventListener("submit", function (e) {
      var f = e.target;
      if (f.getAttribute("data-form") === "start") {
        e.preventDefault();
        var v = f.querySelector("input[type=date]").value;
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { state.startDate = v; save(); route(); toast("Start date set to " + fmtDay(v)); }
      }
    });
    document.addEventListener("keydown", onKey);
    $("#menuBtn").addEventListener("click", function () { setMenu(!$("#sidebar").classList.contains("open")); });
    $("#backdrop").addEventListener("click", function () { setMenu(false); });
    window.addEventListener("hashchange", onHash);
    window.addEventListener("storage", function (e) {
      if (e.key !== STORE_KEY || !e.newValue) return;
      state = load();
      applyTheme();
      refreshChrome();
      var a = document.activeElement, editing = a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT");
      if (session || editing) return;
      var y = window.scrollY;
      syncing = true;
      try { route(); } finally { syncing = false; }
      window.scrollTo(0, y);
    });
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  function typing(e) {
    var t = e.target, tag = t && t.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable);
  }
  function onKey(e) {
    var pal = $("#palette");
    if (pal && pal.open) {
      if (e.key === "ArrowDown") { e.preventDefault(); movePal(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); movePal(-1); }
      else if (e.key === "Enter") { e.preventDefault(); choosePal(palSel); }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); openPalette(); return; }
    if (e.key === "Escape") { setMenu(false); return; }
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (session && PAGE === "review") {
      if (e.key === " " || e.key === "Enter") { var q = $(".qcard-review"); if (q && !q.classList.contains("is-revealed")) { e.preventDefault(); revealReview(); return; } }
      var map = { 1: "missed", 2: "partly", 3: "got" };
      if (map[e.key] && $(".qcard-review.is-revealed")) { e.preventDefault(); gradeReview(map[e.key]); return; }
    }
    if (gPending) { gPending = false; if (e.key === "h") { location.href = "index.html"; return; } }
    switch (e.key) {
      case "/": e.preventDefault(); openPalette(); break;
      case "?": e.preventDefault(); openHelp(); break;
      case "g": gPending = true; setTimeout(function () { gPending = false; }, 900); break;
      case "t": cycleTheme(); break;
      case "r": if (PAGE !== "review") location.href = "review.html"; else if (!session && dueCards().length) startSession(dueCards(), false); break;
      case "f": if (PAGE === "chunk") runAction("focus"); break;
      case "ArrowLeft": case "ArrowRight":
        if (PAGE === "chunk" && !(e.target.closest && e.target.closest("pre, figure, details, summary, button, a, label, dialog, .stepper-wrap"))) {
          var n = neighbour(currentChunkId(), e.key === "ArrowLeft" ? -1 : 1);
          if (n) location.href = chunkHref(n.id);
        }
        break;
    }
  }
  function onScroll() {
    var fill = $("#readFill"); if (!fill) return;
    if (PAGE !== "chunk" && PAGE !== "guide") { fill.style.width = "0"; return; }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    fill.style.width = (max > 0 ? Math.min(100, window.scrollY / max * 100) : 0) + "%";
  }

  /* ---------- routing ---------- */
  var GUIDE_IDS = ["how-this-works", "reviewer", "how-this-teaches", "learning-repo", "schedule", "post-resources", "learning-sources"];
  function legacyRedirect() {
    if (PAGE !== "home") return false;
    var raw = (location.hash || "").slice(1);
    if (!raw) return false;
    try { raw = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
    var id = raw.indexOf("chunk-") === 0 ? raw.slice(6) : raw;
    if (course.chunkOrder.indexOf(id) !== -1) { location.replace("chunk.html?id=" + encodeURIComponent(id)); return true; }
    if (GUIDE_IDS.indexOf(raw) !== -1) { location.replace("guide.html#" + raw); return true; }
    if (raw === "progress") { location.replace("progress.html"); return true; }
    return false;
  }
  function onHash() {
    if (legacyRedirect()) return;
    var raw = (location.hash || "").slice(1);
    if (!raw) return;
    try { raw = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
    var el = document.getElementById(raw);
    if (!el) return;
    if (el.tagName === "DETAILS") el.open = true;
    var det = el.closest && el.closest("details"); if (det) det.open = true;
    el.scrollIntoView({ block: "start" });
    if (PAGE === "home" && raw.indexOf("module-") === 0) {
      el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    }
  }
  function route() {
    observers.forEach(function (o) { o.disconnect(); }); observers = [];
    $("#sidebar").innerHTML = sidebarHtml();
    if (PAGE === "chunk") renderChunk();
    else if (PAGE === "review") renderReview();
    else if (PAGE === "progress") renderProgress();
    else if (PAGE === "guide") renderGuide();
    else renderHome();
    refreshChrome();
    var active = $(".side-chunk.active");
    if (active && active.scrollIntoView) {
      var sb = $("#sidebar");
      sb.scrollTop = Math.max(0, active.offsetTop - sb.clientHeight / 2);
    }
  }

  function getJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("Failed to load " + url + ": " + r.status); return r.json(); });
  }

  renderChrome();
  getJson("data/course.json").then(function (c) {
    course = c;
    if (legacyRedirect()) return new Promise(function () {});
    return Promise.all(course.chunkOrder.map(function (id) { return getJson("data/chunks/" + id + ".json"); }));
  }).then(function (list) {
    chunks = list;
    chunks.forEach(function (c) { byId[c.id] = c; });
    // Cards for chunks finished before review existed (or imported) are due the day after they were done.
    chunks.forEach(function (c) { if (isDone(c.id)) ensureCards(c, addDays(cs(c.id).done || dayKey(), 1)); });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    wire();
    route();
    if (PAGE === "chunk" && location.hash) setTimeout(onHash, 0);
    else if (location.hash) onHash();
    else if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
    document.body.setAttribute("data-ready", "true");
  }).catch(function (err) {
    var main = $("#main");
    if (main) main.innerHTML = '<section class="empty">' + icon("alert") + "<h1>Could not load the course</h1><p>" + esc(err.message) + '</p><p class="small muted">If you opened the file from disk, serve the folder instead: python3 -m http.server -d site 8000</p></section>';
    console.error(err);
  });
})();
