/* Saved progress: the one place that reads and writes localStorage, under STORE_KEY.
   Every page uses it. Progress from the first version of the site (OLD_KEY) is migrated.
   `state` is a live binding: replace it with setState, never by assigning to the import. */
import { STEPS } from "../../lib/method.js";
import { addDays, dayKey, daysBetween } from "./util.js";
import { byId, chunks, course, weekChunks } from "./course.js";

export var STORE_KEY = "agency-learning-v2";
export var OLD_KEY = "agency-learning-progress-v1";
/** Days until a card comes back, by box. */
export var INTERVALS = [1, 7, 21, 60, 120];
/** A card in this box or higher has survived 21 days and counts as mastered. */
export var MASTERED_BOX = 3;

/** owner/name on GitHub. */
export var REPO_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.+$)[A-Za-z0-9._-]{1,100}$/;

export function blank() { return { v: 2, chunks: {}, milestones: {}, cards: {}, activity: {}, last: null, startDate: null, prefs: {} }; }

/** Repairs anything loaded or imported, so nothing unexpected reaches the page. */
export function normalise(s) {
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
    // Repo paths first found, and repos GitHub was opened for: maps to day keys.
    ["found", "opened"].forEach(function (f) {
      if (!c[f] || typeof c[f] !== "object" || Array.isArray(c[f])) { delete c[f]; return; }
      Object.keys(c[f]).forEach(function (k) { if (!dayOr(c[f][k])) delete c[f][k]; });
    });
    delete c.committed;
  });
  s.startDate = dayOr(s.startDate) || null;
  if (s.last !== null && typeof s.last !== "string") s.last = null;
  if (["light", "dark", "system"].indexOf(s.prefs.theme) === -1) delete s.prefs.theme;
  s.prefs.focus = !!s.prefs.focus;
  if (typeof s.prefs.repo !== "string" || !REPO_RE.test(s.prefs.repo)) delete s.prefs.repo;
  s.v = 2;
  return s;
}
/** Progress saved by the first version of the site: a flat map of "chunk-2.2": true. */
export function fromV1(old) {
  var s = blank();
  Object.keys(old || {}).forEach(function (k) {
    if (!old[k]) return;
    if (k.indexOf("chunk-") === 0) s.chunks[k.slice(6)] = { s: "done", done: dayKey() };
    else if (k.indexOf("milestone-") === 0) s.milestones[k] = dayKey();
  });
  return s;
}
export function load() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) return normalise(JSON.parse(raw));
    var old = localStorage.getItem(OLD_KEY);
    if (old) return fromV1(JSON.parse(old));
  } catch (e) { /* storage unavailable or corrupt */ }
  return blank();
}

export var state = load();
export function setState(next) { state = next; }

/* After every save the page frame and the current page refresh themselves. */
var refreshers = { chrome: function () {}, page: function () {} };
export function onRefresh(which, fn) { refreshers[which] = fn; }
/** Writes progress without redrawing anything. */
export function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
}
export function save() {
  persist();
  refreshers.chrome();
  refreshers.page();
}
/** True while redrawing because another tab saved. Pages must not write back then, or two tabs would ping-pong. */
export var syncing = false;
export function setSyncing(on) { syncing = on; }

/** Counts one action today, for the streak and the activity map. */
export function bump() { var k = dayKey(); state.activity[k] = (state.activity[k] || 0) + 1; }

/* ---------- chunks ---------- */
/** A chunk's saved progress, for reading. */
export function cs(id) { return state.chunks[id] || {}; }
/** A chunk's saved progress, for writing: created if missing. */
export function cw(id) { return state.chunks[id] || (state.chunks[id] = {}); }
export function isDone(id) { return cs(id).s === "done"; }
export function doneCount() { return chunks.filter(function (c) { return isDone(c.id); }).length; }
function allTicked(arr, n) { if (!n) return true; for (var i = 0; i < n; i++) if (!(arr && arr[i])) return false; return true; }
export function stepDone(c, step) {
  var s = cs(c.id);
  if (step === "learn") return !!(s.seen && s.seen.learn);
  if (step === "recall") return (c.quiz || []).every(function (q, i) { return s.grade && s.grade[i]; });
  if (step === "build") return allTicked(s.repo, c.repoCount);
  if (step === "check") return allTicked(s.dod, c.doneCount);
  if (step === "review") return !!s.reviewed;
  return false;
}
export function stepsDone(c) { return STEPS.filter(function (st) { return stepDone(c, st.id); }).length; }
/** "done", "active" (started) or "new". */
export function status(c) {
  var s = cs(c.id);
  if (s.s === "done") return "done";
  if (s.s === "active" || stepsDone(c) > 0) return "active";
  return "new";
}
export function firstOpenStep(c) {
  for (var i = 0; i < STEPS.length; i++) if (!stepDone(c, STEPS[i].id)) return STEPS[i].id;
  return "finish";
}
/** The chunk to carry on with: the last one opened, else one in progress, else the first not done. */
export function resumeChunk() {
  if (state.last && byId[state.last] && !isDone(state.last)) return byId[state.last];
  var act = chunks.filter(function (c) { return status(c) === "active"; })[0];
  if (act) return act;
  return chunks.filter(function (c) { return !isDone(c.id); })[0] || null;
}
export function streak() {
  var k = dayKey(), n = 0;
  if (!state.activity[k]) k = addDays(k, -1);
  while (state.activity[k]) { n++; k = addDays(k, -1); }
  return n;
}
export function longestStreak() {
  var days = Object.keys(state.activity).filter(function (k) { return state.activity[k]; }).sort();
  var best = 0, run = 0, prev = null;
  days.forEach(function (k) { run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = k; });
  return best;
}

/* ---------- spaced review cards ---------- */
export function cardKey(id, i) { return id + ":" + i; }
/** Adds a card for each of a chunk's questions that has none yet. */
export function ensureCards(c, dueDay) {
  (c.quiz || []).forEach(function (q, i) {
    var k = cardKey(c.id, i);
    if (!state.cards[k]) state.cards[k] = { box: 0, due: dueDay };
  });
}
export function cardList() {
  return Object.keys(state.cards).map(function (k) {
    var p = k.split(":"), c = byId[p[0]], q = c && c.quiz && c.quiz[Number(p[1])];
    return q ? { key: k, chunk: c, i: Number(p[1]), q: q, card: state.cards[k] } : null;
  }).filter(Boolean);
}
export function dueCards() { var t = dayKey(); return cardList().filter(function (x) { return x.card.due <= t; }); }
/** Missed goes back to 1 day, partly halves the interval, nailed it moves up a box. */
export function nextInterval(card, grade) {
  if (grade === "missed") return { box: 0, days: 1 };
  if (grade === "partly") return { box: card.box, days: Math.max(1, Math.ceil(INTERVALS[card.box] / 2)) };
  var box = Math.min(card.box + 1, INTERVALS.length - 1);
  return { box: box, days: INTERVALS[box] };
}
export function gradeCard(key, grade) {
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
/** True if the cards left can still be laid out with no two from one chunk together, given
    the chunk of the card just placed: no chunk may hold more than half of them, rounded up,
    and the one just placed no more than half, rounded down. */
function canSpread(pool, prev) {
  var n = pool.length, count = {};
  pool.forEach(function (x) { count[x.chunk.id] = (count[x.chunk.id] || 0) + 1; });
  return Object.keys(count).every(function (id) { return count[id] <= (id === prev ? Math.floor(n / 2) : Math.ceil(n / 2)); });
}
/** Shuffles, never putting two cards from the same chunk back to back where some order avoids
    it. Where none does, the chunk with most cards left goes first, so as few as possible touch. */
export function interleave(list) {
  var pool = shuffle(list.slice()), out = [];
  while (pool.length) {
    var prev = out.length ? out[out.length - 1].chunk.id : null, pick = -1, fallback = -1, count = {};
    pool.forEach(function (x) { count[x.chunk.id] = (count[x.chunk.id] || 0) + 1; });
    for (var i = 0; i < pool.length && pick === -1; i++) {
      if (pool[i].chunk.id === prev) continue;
      if (fallback === -1 || count[pool[i].chunk.id] > count[pool[fallback].chunk.id]) fallback = i;
      if (canSpread(pool.slice(0, i).concat(pool.slice(i + 1)), pool[i].chunk.id)) pick = i;
    }
    out.push(pool.splice(pick !== -1 ? pick : fallback !== -1 ? fallback : 0, 1)[0]);
  }
  return out;
}

/* ---------- the 12 week plan ---------- */
/** Where the learner is in the plan, from their start date. Null until they set one. */
export function weekInfo() {
  if (!state.startDate || !course.weeks) return null;
  var n = Math.floor(daysBetween(state.startDate, dayKey()) / 7) + 1;
  var total = course.weeks.length;
  var idx = Math.max(1, Math.min(n, total));
  var expected = [];
  course.weeks.slice(0, n > total ? total : idx - 1).forEach(function (w) { expected = expected.concat(weekChunks(w)); });
  var behind = expected.filter(function (id) { return !isDone(id); });
  return { n: n, idx: idx, total: total, week: course.weeks[idx - 1], ids: weekChunks(course.weeks[idx - 1]), behind: behind, before: n < 1, after: n > total };
}
