/* The home page. Astro builds the first-visit hero and the learning path (src/components/HomePage.astro);
   this swaps the hero for a dashboard once there is progress, and marks progress on the path. */
import { MILESTONES, STEPS, esc, icon } from "../../lib/method.js";
import { $, $$, addDays, dayKey, fmtDay, fmtMins, plural, relDay } from "../lib/util.js";
import { ROOT, byId, chunkHref, chunks, chunksIn, course, modNum, modStyle, moduleOf, totalMins } from "../lib/course.js";
import { cardList, doneCount, dueCards, firstOpenStep, isDone, resumeChunk, save, state, status, stepDone, stepsDone, streak, weekInfo } from "../lib/store.js";
import { chunkIcon, ringSvg, statTile, toast } from "../lib/ui.js";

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
      var c = byId[id];
      return '<li><a class="wchip is-' + status(c) + '" href="' + esc(chunkHref(id)) + '">' + '<span class="st">' + chunkIcon(c) + "</span>" + esc(id) + " " + esc(c.title) + "</a></li>";
    }).join("") + "</ul>" +
    '<p class="muted small">' + done + " of " + w.ids.length + " done this week. Review: " + esc(w.week[2]) + "." +
    (w.behind.length ? " Catch up first: reviews come before new material, and if a week slips, move the milestone weeks rather than skipping reviews." : "") + "</p>" +
    '<a class="link-more" href="' + ROOT + 'progress.html#plan">See the whole plan' + icon("arrowRight") + "</a></div>";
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
function welcomeHtml() {
  var done = doneCount(), total = chunks.length, pct = Math.round(done / total * 100);
  var resume = resumeChunk(), sk = streak(), due = dueCards().length;
  var h = [];
  h.push('<section class="welcome" id="overview"><div class="welcome-head"><p class="eyebrow">' + icon("sparkles") + (sk > 1 ? plural(sk, "day") + " in a row, keep it up" : "Welcome back") + "</p>" +
    "<h1>" + (resume ? "Pick up where you left off" : "You finished the course") + "</h1></div>");
  h.push('<div class="dash">');
  if (resume) {
    var m = moduleOf(resume.mod), step = firstOpenStep(resume), rpct = Math.round(stepsDone(resume) / STEPS.length * 100);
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
    '<a class="stat stat-ring" href="' + ROOT + 'progress.html">' + ringSvg(pct, "ring-lg") + "<div><b>" + pct + "%</b><span>" + done + " of " + total + " chunks</span></div></a>" +
    statTile("flame", sk, plural(sk, "day").replace(/^\d+ /, "") + " streak", '<span class="week-dots">' + weekDots() + "</span>", "stat-streak" + (state.activity[dayKey()] ? " is-hot" : "")) +
    '<a class="stat stat-due' + (due ? " has-due" : "") + '" href="' + ROOT + 'review.html">' + icon("cards") + "<div><b>" + due + "</b><span>" + (due === 1 ? "card" : "cards") + " to review</span>" +
    '<em>' + (due ? "Start review" : nextDueLabel()) + "</em></div></a>" +
    (nm ? '<a class="stat stat-ms" href="' + esc(chunkHref(nm.m.chunk)) + '">' + icon("trophy") + "<div><b>Milestone " + nm.m.n + "</b><span>" + esc(nm.m.title) + "</span><em>" + (nm.left ? plural(nm.left, "chunk") + " to go" : "Ready to claim") + "</em></div></a>" :
      statTile("trophy", "3 of 3", "milestones", "", "stat-ms")) +
    "</div>");
  h.push(weekCard());
  h.push("</div></section>");
  return h.join("");
}

/** Shows the hero on a first visit, else the dashboard, then marks progress on the path. */
export function render() {
  var fresh = doneCount() === 0 && !chunks.some(function (c) { return status(c) === "active"; });
  document.documentElement.classList.remove("has-progress");
  var hero = $("[data-hero]"), old = $(".welcome");
  if (old) old.remove();
  if (hero) {
    hero.hidden = !fresh;
    // Only the section on show is the #overview target.
    if (fresh) hero.id = "overview"; else hero.removeAttribute("id");
    if (!fresh) hero.insertAdjacentHTML("afterend", welcomeHtml());
  }
  refresh();
}
/** Marks progress on the path, which Astro built with every chunk not started. */
export function refresh() {
  $$("[data-row-chunk]").forEach(function (a) {
    var c = byId[a.getAttribute("data-row-chunk")], st = status(c);
    a.className = "crow is-" + st;
    a.querySelector(".st").innerHTML = chunkIcon(c);
    a.querySelector(".tick").textContent = st === "done" ? "\u2713" : "";
    a.querySelector(".sr-only").textContent = st === "done" ? ", done" : st === "active" ? ", in progress" : "";
  });
  $$("[data-module]").forEach(function (li) {
    var m = moduleOf(li.getAttribute("data-module")), list = chunksIn(m.id);
    var d = list.filter(function (c) { return isDone(c.id); }).length, complete = d === list.length;
    li.className = "module" + (complete ? " is-complete" : d ? " is-started" : "");
    li.querySelector(".module-node").innerHTML = complete ? icon("check") : esc(modNum(m));
    li.querySelector("[data-mod-done]").textContent = d + "/" + list.length;
    li.querySelector("[data-mod-left]").textContent = complete ? "complete" : fmtMins(totalMins(list.filter(function (c) { return !isDone(c.id); }))) + " left";
    $$(".seg", li).forEach(function (seg, i) { seg.className = "seg is-" + status(list[i]); });
  });
}

export var actions = {};

export function init() {
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.getAttribute("data-form") !== "start") return;
    e.preventDefault();
    var v = f.querySelector("input[type=date]").value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { state.startDate = v; save(); render(); toast("Start date set to " + fmtDay(v)); }
  });
}
