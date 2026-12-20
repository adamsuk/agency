/* The progress page, drawn here because everything on it depends on saved progress. */
import { LEARNING_REPO, MILESTONES, esc, icon } from "../../lib/method.js";
import { $, addDays, dayKey, fmtDay, fmtMins, parseDay, plural } from "../lib/util.js";
import { ROOT, byId, chunkHref, chunks, chunksIn, course, modStyle, totalMins, weekChunks } from "../lib/course.js";
import { REPO_RE, MASTERED_BOX, blank, bump, cardList, doneCount, fromV1, isDone, longestStreak, normalise, save, setState, state, status, streak, weekInfo } from "../lib/store.js";
import { chunkIcon, confetti, footer, ringSvg, statTile, toast } from "../lib/ui.js";
import { checkRepo, describe, forgetCheck, lastCheck, repoName, repoUrl } from "../lib/repo.js";

export function render() {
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
    return '<li' + modStyle(m.id) + '><a href="' + ROOT + 'index.html#module-' + esc(m.id) + '"><span class="mb-name">' + esc(m.label) + '</span><span class="mb-bar"><span style="width:' + Math.round(d / list.length * 100) + '%"></span></span><span class="mb-n">' + d + "/" + list.length + "</span></a></li>";
  }).join("") + "</ul></section>");
  h.push(planHtml());
  h.push(repoHtml());
  h.push('<section class="block" id="data"><div class="section-head"><h2>Your data</h2><p>Move your progress to another browser, or start again.</p></div><div class="data-actions">' +
    '<button class="btn btn-ghost" type="button" data-action="export">' + icon("download") + "Export progress</button>" +
    '<label class="btn btn-ghost">' + icon("upload") + 'Import progress<input type="file" accept="application/json,.json" id="importFile" class="sr-only"></label>' +
    '<button class="btn btn-danger" type="button" data-action="reset" id="resetProgress">' + icon("reset") + "Reset progress</button></div></section>");
  h.push(footer());
  $("#main").innerHTML = h.join("");
  if (repoName()) checkRepo(false).then(showRepoStatus);
}
export function refresh() {}

/* ---------- the learner's repo ---------- */
function repoHtml() {
  var r = repoName();
  return '<section class="block" id="repo"><div class="section-head"><h2>Your learning repo</h2>' +
    '<p>Link your ' + LEARNING_REPO + ' repo on GitHub. Chunk pages then open GitHub with your recall answers ready to commit. If the repo is public, the site also reads its file list and ticks Build items you have pushed. Nothing is sent to GitHub except that public read, and the site never signs in.</p></div>' +
    '<form class="inline-form" data-form="repo"><label for="repoName">GitHub repo</label><input type="text" id="repoName" value="' + esc(r) + '" placeholder="username/' + LEARNING_REPO + '" autocomplete="off" spellcheck="false" required>' +
    '<button class="btn btn-soft" type="submit">' + (r ? "Update" : "Link repo") + "</button>" +
    (r ? '<button class="linkbtn" type="button" data-action="repo-check">Check now</button><button class="linkbtn" type="button" data-action="repo-clear">Unlink</button>' : "") + "</form>" +
    (r ? '<p class="small muted"><a href="' + esc(repoUrl()) + '" target="_blank" rel="noopener">Open ' + esc(r) + " on GitHub</a>. " + '<span data-repo-status role="status" aria-live="polite">' + esc(describe(lastCheck())) + "</span></p>" : "") +
    "</section>";
}
function showRepoStatus(check) {
  var el = $("[data-repo-status]"); if (el && check) el.textContent = describe(check);
}
/** "scott" alone means scott/agents-learning; a pasted github.com link is accepted too. */
function readRepo(v) {
  v = String(v).trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "").replace(/\/+$/, "");
  if (v && v.indexOf("/") === -1) v += "/" + LEARNING_REPO;
  return REPO_RE.test(v) ? v : "";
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
      '<div class="pw-chunks">' + ids.map(function (id) { var c = byId[id]; return '<a class="wchip is-' + status(c) + '" href="' + esc(chunkHref(id)) + '" title="' + esc(c.title) + '"><span class="st">' + chunkIcon(c) + "</span>" + esc(id) + "</a>"; }).join("") + "</div>" +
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
      setState(next);
      save();
      toast("Progress imported");
      render();
    } catch (e) { toast("That file is not a progress export", "err"); }
  };
  r.readAsText(file);
  var input = $("#importFile"); if (input) input.value = "";
}

export var actions = {
  export: exportProgress,
  reset: function () {
    if (!window.confirm("Reset all progress, answers and review cards in this browser? This can not be undone.")) return;
    var next = blank(); next.prefs.theme = state.prefs.theme; setState(next); save(); render(); toast("Progress reset");
  },
  "clear-start": function () { state.startDate = null; save(); render(); },
  "repo-check": function () { var el = $("[data-repo-status]"); if (el) el.textContent = "Checking\u2026"; checkRepo(true).then(showRepoStatus); },
  "repo-clear": function () { delete state.prefs.repo; forgetCheck(); save(); render(); toast("Repo unlinked"); }
};

export function init() {
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "importFile" && t.files && t.files[0]) { importProgress(t.files[0]); return; }
    var key = t.getAttribute && t.getAttribute("data-check");
    if (!key || key.indexOf("milestone:") !== 0) return;
    var id = key.slice(10);
    if (t.checked) state.milestones[id] = dayKey(); else delete state.milestones[id];
    bump(); save();
    var card = t.closest(".ms-card");
    if (card) { card.classList.toggle("is-on", t.checked); card.querySelector(".ms-state").textContent = t.checked ? "Achieved " + fmtDay(dayKey()) : "Not yet"; }
    if (t.checked) { confetti(); toast("Milestone achieved", "win"); }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.getAttribute("data-form") === "repo") {
      e.preventDefault();
      var r = readRepo(f.querySelector("input").value);
      if (!r) { toast("Enter it as username/" + LEARNING_REPO, "err"); return; }
      if (r !== repoName()) forgetCheck();
      state.prefs.repo = r; save(); render(); toast("Linked " + r);
      return;
    }
    if (f.getAttribute("data-form") !== "start") return;
    e.preventDefault();
    var v = f.querySelector("input[type=date]").value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { state.startDate = v; save(); render(); toast("Start date set to " + fmtDay(v)); }
  });
}
