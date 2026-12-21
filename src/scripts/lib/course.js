/* The course, read from the JSON that Astro puts in every page (see src/lib/course.ts,
   getCourseIndex), and helpers that answer questions about it. Nothing here is saved progress. */
import { APPROACHES, MILESTONES, approachKey, esc, icon } from "../../lib/method.js";
import { parseMins } from "./util.js";

var el = document.getElementById("course-data");
export var course = el ? JSON.parse(el.textContent) : null;
export var chunks = course ? course.chunks : [];
export var byId = {};
chunks.forEach(function (c) { byId[c.id] = c; });

/** Which page this is, from data-page on <body>: home, chunk, review, progress, guide or notfound. */
export var PAGE = document.body.getAttribute("data-page") || "home";
/** The site root, such as /agency/. Every link starts here, because chunk pages are one folder down. */
export var ROOT = document.body.getAttribute("data-root") || "/";

export function chunkHref(id, step) { return ROOT + "chunks/" + encodeURIComponent(id) + "/" + (step ? "#" + step : ""); }
export function moduleOf(id) { return course.modules.filter(function (m) { return m.id === id; })[0]; }
export function chunksIn(mod) { return chunks.filter(function (c) { return c.mod === mod; }); }
function modIndex(mod) { return course.modules.indexOf(moduleOf(mod)); }
export function modHue(mod) { return Math.round((modIndex(mod) * 36 + 232) % 360); }
export function modStyle(mod) { return ' style="--mh:' + modHue(mod) + '"'; }
export function modNum(m) { return String(m.label).split(".")[0]; }
export function modName(m) { return String(m.label).replace(/^\d+\.\s*/, ""); }
export function approachChip(c) {
  var a = APPROACHES[approachKey(c.approach)];
  return '<span class="chip chip-approach" style="--ah:' + a.hue + '" title="' + esc(a.label + ". " + a.why) + '">' + icon(a.icon) + esc(c.approach) + "</span>";
}
export function totalMins(list) { return list.reduce(function (s, c) { return s + parseMins(c.time); }, 0); }

/** The chunk on a chunk page, from data-chunk on <body>. */
export function currentChunkId() { return document.body.getAttribute("data-chunk") || ""; }
export function neighbour(id, d) {
  var order = course.chunkOrder, i = order.indexOf(id);
  return i === -1 ? null : byId[order[i + d]] || null;
}

/* ---------- reading chunk ids out of course text ---------- */
export function idsInText(text) {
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
/** A week's chunks: those in its Chunks column and any review chunk named in its Review
    column, such as "1.3 the next day", so every chunk belongs to a week. */
export function weekChunks(w) { return idsInText(w[1] + " " + w[2]); }
export function prereqIds(c) {
  var t = String(c.prereq || ""), ids = idsInText(t);
  // "Module 1", "Modules 2 and 3" or "Modules 4 to 7".
  t.replace(/Modules? (\d+)(?: (and|to) (\d+))?/g, function (m, a, how, b) {
    var from = Number(a), to = b === undefined ? from : Number(b), nums = how === "to" ? [] : [from, to];
    if (how === "to") for (var n = from; n <= to; n++) nums.push(n);
    nums.forEach(function (n) {
      var mod = course.modules[n];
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
