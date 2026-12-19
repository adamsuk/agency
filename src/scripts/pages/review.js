/* The spaced review page, drawn here because everything on it depends on saved progress. */
import { esc, icon } from "../../lib/method.js";
import { $, addDays, dayKey, fmtDay, plural, relDay } from "../lib/util.js";
import { ROOT, chunkHref, chunks, modStyle, moduleOf } from "../lib/course.js";
import { MASTERED_BOX, bump, cardKey, cardList, dueCards, gradeCard, interleave, isDone, nextInterval, save, state, status } from "../lib/store.js";
import { confetti, footer, statTile } from "../lib/ui.js";

var session = null;

export function render() {
  var all = cardList(), due = dueCards(), t = dayKey();
  var mastered = all.filter(function (x) { return x.card.box >= MASTERED_BOX; }).length;
  var h = ['<section class="page-head"><p class="eyebrow">' + icon("repeat") + "Spaced review</p><h1>Review</h1>" +
    '<p class="lead">Each question you finish comes back at about 1, 7 and 21 days. Cards are mixed across chunks on purpose: choosing the right idea is half the skill.</p></section>'];
  h.push('<div class="tiles tiles-4">' + statTile("cards", due.length, "due now", "", due.length ? "has-due" : "") +
    statTile("repeat", all.length - mastered, "learning") + statTile("trophy", mastered, "mastered", "<em>Survived 21 days</em>") + statTile("layers", all.length, "cards in total") + "</div>");
  h.push('<section class="block review-stage" id="stage"></section>');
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
}
export function refresh() {}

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
/** Questions from finished chunks, else started ones, else the first few, outside the schedule. */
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
function reveal() {
  var q = $(".qcard-review");
  if (q && !q.classList.contains("is-revealed")) { q.classList.add("is-revealed"); var b = q.querySelector(".g-partly"); if (b && b.focus) b.focus(); }
}
function grade(g) {
  var x = session && session.list[session.i];
  if (!x) return;
  session.tally[g]++;
  if (x.card) gradeCard(x.key, g); else bump();
  session.i++;
  save();
  showCard();
}
function showSummary() {
  var t = session.tally, total = t.got + t.partly + t.missed, due = dueCards().length;
  $("#stage").innerHTML = '<div class="stage-card stage-done">' + icon("trophy", "big") + "<h2>Session complete</h2>" +
    "<p>" + plural(total, "card") + " reviewed. " + (t.missed ? "The ones you missed come back tomorrow." : "Strong recall.") + "</p>" +
    '<div class="tally"><span class="g-got"><b>' + t.got + '</b>Nailed it</span><span class="g-partly"><b>' + t.partly + '</b>Partly</span><span class="g-missed"><b>' + t.missed + "</b>Missed</span></div>" +
    '<div class="finish-actions"><a class="btn btn-primary" href="' + ROOT + 'index.html">Back home' + icon("arrowRight") + "</a>" +
    (due ? '<button class="btn btn-ghost" type="button" data-action="start-review">Review ' + plural(due, "more card") + "</button>" : "") + "</div></div>";
  session = null;
  confetti();
}

export var actions = {
  "start-review": function () { startSession(dueCards(), false); },
  practice: function () { startSession(practiceSet(), true); },
  "end-review": function () { if (session && session.i > 0) showSummary(); else { session = null; stageIdle(); } },
  "review-reveal": reveal,
  "review-grade": function (el) { grade(el.getAttribute("data-grade")); }
};
/** True during a session, so another tab saving does not redraw the card mid-answer. */
export function busy() { return !!session; }
/** Space or Enter reveals, 1 to 3 grade, R starts a review. */
export function onKey(e) {
  if (session) {
    if (e.key === " " || e.key === "Enter") { var q = $(".qcard-review"); if (q && !q.classList.contains("is-revealed")) { e.preventDefault(); reveal(); return true; } }
    var map = { 1: "missed", 2: "partly", 3: "got" };
    if (map[e.key] && $(".qcard-review.is-revealed")) { e.preventDefault(); grade(map[e.key]); return true; }
  }
  if (e.key === "r") { if (!session && dueCards().length) startSession(dueCards(), false); return true; }
  return false;
}
