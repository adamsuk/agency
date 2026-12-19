/* The page frame every page shares: top bar, course map, tab bar, theme, search palette,
   keyboard shortcuts and sync between tabs. Astro builds the markup (src/components/Chrome.astro);
   this fills in progress and handles events. Anything page-specific goes to the page module. */
import { esc, icon } from "../lib/method.js";
import { $, $$, dayKey, plural } from "./lib/util.js";
import { PAGE, ROOT, byId, chunkHref, chunks, chunksIn, course, currentChunkId, modStyle, moduleOf, neighbour } from "./lib/course.js";
import { STORE_KEY, doneCount, dueCards, isDone, load, resumeChunk, save, setState, setSyncing, state, status, streak } from "./lib/store.js";
import { chunkIcon, toast, writeClipboard } from "./lib/ui.js";

var page = { render: function () {}, refresh: function () {}, actions: {} };

/* ---------- progress in the frame ---------- */
export function refreshChrome() {
  var done = doneCount(), total = chunks.length, pct = total ? Math.round(done / total * 100) : 0;
  var pill = $("#progressPill");
  if (pill) pill.textContent = done + " of " + total + " chunks done";
  var ring = $("#ringChip");
  if (ring) {
    ring.querySelector(".ring-fg").setAttribute("stroke-dasharray", pct + " 100");
    ring.setAttribute("aria-label", "Progress: " + done + " of " + total + " chunks done");
    ring.setAttribute("title", pct + "% of the course done");
  }
  var sk = streak(), chip = $("#streakChip"), today = !!state.activity[dayKey()];
  if (chip) {
    chip.querySelector("b").textContent = sk;
    chip.classList.toggle("is-hot", sk > 0 && today);
    chip.setAttribute("title", sk ? plural(sk, "day") + " in a row" + (today ? "" : ". Do something today to keep it going") : "Start a streak: finish a step today");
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
    a.querySelector(".st").innerHTML = chunkIcon(c);
  });
  $$("[data-mod-count]").forEach(function (el) {
    var list = chunksIn(el.getAttribute("data-mod-count"));
    var d = list.filter(function (c) { return isDone(c.id); }).length;
    el.textContent = d + "/" + list.length;
    el.classList.toggle("is-complete", d === list.length);
  });
}
/** Off a chunk page, opens the module of the chunk to carry on with. On one, scrolls the map to it. */
function placeSidebar() {
  var sb = $("#sidebar"); if (!sb) return;
  if (PAGE !== "chunk") {
    var r = resumeChunk(), det = r && $('[data-side-mod="' + r.mod + '"]');
    if (det) det.open = true;
  }
  var active = $(".side-chunk.active");
  if (active) sb.scrollTop = Math.max(0, active.offsetTop - sb.clientHeight / 2);
}

/* ---------- theme ---------- */
export function applyTheme() {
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

/* ---------- search palette and dialogs ---------- */
var GUIDE = [["how-this-works", "How this works"], ["reviewer", "Using your own agentic reviewer"], ["how-this-teaches", "How this course teaches"], ["learning-repo", "Your GitHub learning repo"], ["schedule", "12 week schedule"], ["post-resources", "Resources from the post"], ["learning-sources", "Sources on learning"]];
var palItems = [], palSel = 0;
function paletteSource() {
  var items = [];
  var r = resumeChunk();
  if (r) items.push({ group: "Continue", title: r.id + " " + r.title, sub: "Resume where you left off", href: chunkHref(r.id), icon: "play", hay: "resume continue " + r.title });
  var due = dueCards().length;
  items.push({ group: "Go to", title: "Home", sub: "Dashboard and learning path", href: ROOT + "index.html", icon: "home", hay: "home dashboard path contents" });
  items.push({ group: "Go to", title: "Review", sub: due ? plural(due, "card") + " due" : "Spaced review", href: ROOT + "review.html", icon: "cards", hay: "review spaced flashcards cards quiz" });
  items.push({ group: "Go to", title: "Progress", sub: "Activity, milestones and plan", href: ROOT + "progress.html", icon: "chart", hay: "progress stats milestones heatmap plan export" });
  GUIDE.forEach(function (g) {
    items.push({ group: "Guide", title: g[1], sub: "Guide", href: ROOT + "guide.html#" + g[0], icon: "compass", hay: "guide " + g[1] });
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
  var h = "", lastGroup = "";
  if (!src.length) h = '<li class="pal-empty">No matches. Try a chunk number like 3.4, or a topic like memory.</li>';
  src.forEach(function (it, i) {
    if (it.group !== lastGroup && !terms.length) { h += '<li class="pal-group" role="presentation">' + esc(it.group) + "</li>"; lastGroup = it.group; }
    h += '<li role="option" id="pal-' + i + '" class="pal-item' + (i === 0 ? " is-sel" : "") + '" data-pal="' + i + '"' + (it.mod ? modStyle(it.mod) : "") + ">" + icon(it.icon) +
      '<span class="pal-text"><b>' + esc(it.title) + "</b>" + (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</span>" + icon("chevronRight", "pal-go") + "</li>";
  });
  $("#palList").innerHTML = h;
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

function setMenu(open) {
  var sb = $("#sidebar"), bd = $("#backdrop"), btn = $("#menuBtn");
  sb.classList.toggle("open", open);
  bd.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("menu-open", open);
}
function copyFrom(btn) {
  var fig = btn.closest("figure"), code = fig && fig.querySelector("code");
  writeClipboard(code ? code.textContent : "", function () {
    btn.classList.add("is-copied"); btn.lastChild.textContent = "Copied";
    setTimeout(function () { btn.classList.remove("is-copied"); btn.lastChild.textContent = "Copy"; }, 1600);
  });
}

/* ---------- events ---------- */
var ACTIONS = {
  theme: cycleTheme,
  palette: openPalette,
  help: openHelp,
  "close-dialog": closeDialogs,
  copy: copyFrom
};
/** Runs a data-action, from the frame's actions or the page's. */
function runAction(name, el) {
  var fn = ACTIONS[name] || page.actions[name];
  if (fn) fn(el);
}
function typing(e) {
  var t = e.target, tag = t && t.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable);
}
var gPending = false;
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
  if (page.onKey && page.onKey(e)) return;
  if (gPending) { gPending = false; if (e.key === "h") { location.href = ROOT + "index.html"; return; } }
  switch (e.key) {
    case "/": e.preventDefault(); openPalette(); break;
    case "?": e.preventDefault(); openHelp(); break;
    case "g": gPending = true; setTimeout(function () { gPending = false; }, 900); break;
    case "t": cycleTheme(); break;
    case "r": if (PAGE !== "review") location.href = ROOT + "review.html"; break;
    case "f": runAction("focus"); break;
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
/** Another tab saved: reload progress and redraw, unless that would lose what is in progress here. */
function onStorage(e) {
  if (e.key !== STORE_KEY || !e.newValue) return;
  setState(load());
  applyTheme();
  refreshChrome();
  var a = document.activeElement, editing = a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT");
  if ((page.busy && page.busy()) || editing) return;
  var y = window.scrollY;
  setSyncing(true);
  try { page.render(); } finally { setSyncing(false); }
  window.scrollTo(0, y);
}

/* ---------- old addresses and in-page links ---------- */
var GUIDE_IDS = GUIDE.map(function (g) { return g[0]; });
/** Sends home page addresses from the first version of the site, such as #chunk-2.2 or #reviewer, to their new pages. */
export function legacyRedirect() {
  if (PAGE !== "home") return false;
  var raw = (location.hash || "").slice(1);
  if (!raw) return false;
  try { raw = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
  var id = raw.indexOf("chunk-") === 0 ? raw.slice(6) : raw;
  if (course.chunkOrder.indexOf(id) !== -1) { location.replace(chunkHref(id)); return true; }
  if (GUIDE_IDS.indexOf(raw) !== -1) { location.replace(ROOT + "guide.html#" + raw); return true; }
  if (raw === "progress") { location.replace(ROOT + "progress.html"); return true; }
  return false;
}
export function onHash() {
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

/** Wires the frame's events and hands page-specific actions and keys to `p`. Call once. */
export function startChrome(p) {
  page = p;
  document.addEventListener("click", function (e) {
    var t = e.target;
    var act = t.closest && t.closest("[data-action]");
    if (act) { e.preventDefault(); runAction(act.getAttribute("data-action"), act); return; }
    var pi = t.closest && t.closest("[data-pal]");
    if (pi) { choosePal(Number(pi.getAttribute("data-pal"))); return; }
    if (t.closest && t.closest("#sidebar a")) setMenu(false);
    if (t.tagName === "DIALOG") closeDialogs();
  });
  document.addEventListener("input", function (e) { if (e.target.id === "palInput") renderPalette(e.target.value); });
  document.addEventListener("keydown", onKey);
  $("#menuBtn").addEventListener("click", function () { setMenu(!$("#sidebar").classList.contains("open")); });
  $("#backdrop").addEventListener("click", function () { setMenu(false); });
  window.addEventListener("hashchange", onHash);
  window.addEventListener("storage", onStorage);
  // A page restored by Back or Forward keeps its old progress in memory: reload it.
  window.addEventListener("pageshow", function (e) { if (e.persisted) onStorage({ key: STORE_KEY, newValue: "restored" }); });
  window.addEventListener("scroll", onScroll, { passive: true });
  refreshChrome();
  placeSidebar();
}
