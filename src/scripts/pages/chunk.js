/* A chunk page. Astro builds its content (src/components/ChunkPage.astro); this fills in saved
   progress and handles the steps, so calling render again, after another tab saves, is safe. */
import { MILESTONES, STEPS, esc, icon } from "../../lib/method.js";
import { $, $$, addDays, dayKey, fmtDay, plural, reducedMotion } from "../lib/util.js";
import { ROOT, byId, chunkHref, chunks, currentChunkId, neighbour, prereqIds } from "../lib/course.js";
import { bump, cs, cw, doneCount, dueCards, ensureCards, isDone, persist, save, state, stepDone, stepsDone, syncing } from "../lib/store.js";
import { confetti, copyNow, toast, writeClipboard } from "../lib/ui.js";
import { checkRepo, describe, editFileUrl, forgetCheck, hasPath, lastCheck, newFileUrl, repoName } from "../lib/repo.js";

var c = byId[currentChunkId()] || null;
var observers = [];
var booted = false;

/** On the first render, keeps anything typed or ticked before this script ran: fields that
    differ from their built value, or that the inline script in Base.astro saw change. */
function keepEarlyEdits(s) {
  var n = 0;
  $$("textarea[data-ans]").forEach(function (ta) {
    if (ta.value === ta.defaultValue && !ta.hasAttribute("data-early")) return;
    ta.removeAttribute("data-early");
    s.ans = s.ans || {}; s.ans[ta.getAttribute("data-ans")] = ta.value; n++;
  });
  $$("input[data-check]").forEach(function (box) {
    if (box.checked === box.defaultChecked && !box.hasAttribute("data-early")) return;
    box.removeAttribute("data-early");
    var k = box.getAttribute("data-check").split(":");
    if (k[0] === "reviewed") s.reviewed = box.checked;
    else if (k[0] === "repo" || k[0] === "dod") { s[k[0]] = s[k[0]] || {}; if (box.checked) s[k[0]][k[1]] = true; else delete s[k[0]][k[1]]; }
    n++;
  });
  if (n) bump();
}

export function render() {
  if (!c) return;
  var s = cw(c.id);
  if (!s.s) { s.s = "active"; s.started = dayKey(); }
  state.last = c.id;
  if (!booted) { keepEarlyEdits(s); booted = true; }
  // When redrawing because another tab saved, do not write back, or two open tabs would ping-pong forever.
  if (!syncing) persist();

  // Prerequisites: warn about the ones not done yet.
  var pre = prereqIds(c), missing = pre.filter(function (x) { return !isDone(x); });
  var card = $("[data-prereq]");
  if (card) {
    card.classList.toggle("is-warn", missing.length > 0);
    card.classList.toggle("is-ok", !missing.length);
    card.querySelector(".eyebrow").innerHTML = icon(missing.length ? "alert" : "check") + "Before you start";
    var line = card.querySelector("[data-prereq-status]");
    if (!line && pre.length) { line = document.createElement("p"); line.className = "small"; line.setAttribute("data-prereq-status", ""); card.appendChild(line); }
    if (line) {
      line.innerHTML = !pre.length ? "" : missing.length ?
        "Not done yet: " + missing.slice(0, 6).map(function (x) { return '<a href="' + esc(chunkHref(x)) + '">' + esc(x) + "</a>"; }).join(", ") + (missing.length > 6 ? " and " + (missing.length - 6) + " more" : "") + ". You can still read ahead." :
        "All prerequisites done. You are ready.";
    }
  }

  // Recall: answers, revealed answers and grades.
  $$(".qcard[data-q]").forEach(function (el) {
    var i = Number(el.getAttribute("data-q")), g = s.grade && s.grade[i];
    if (["got", "partly", "missed"].indexOf(g) === -1) g = undefined;
    var revealed = !!(g || (s.rev && s.rev[i]));
    el.className = "qcard" + (revealed ? " is-revealed" : "") + (g ? " is-graded grade-" + g : "");
    var ta = el.querySelector("textarea[data-ans]");
    if (ta) ta.value = (s.ans && s.ans[i]) || "";
    $$(".gbtn", el).forEach(function (b) {
      var on = b.getAttribute("data-grade") === g;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  });

  // Build, Check and Review ticks.
  $$("input[data-check]").forEach(function (box) {
    var k = box.getAttribute("data-check").split(":");
    box.checked = k[0] === "reviewed" ? !!s.reviewed : !!(s[k[0]] && s[k[0]][Number(k[1])]);
  });

  refresh();
  watch();
  setFocus(!!state.prefs.focus);
  syncRepo(false);
}

/* ---------- the learner's repo ---------- */
/** Updates the status text, keeping the Check again button (and its focus) as it is.
    data-checked marks a finished check. */
function setRepoStatus(html, linked, done) {
  var box = $("[data-repo-status]"), text = $("[data-repo-text]"), btn = $('[data-repo-status] [data-action="repo-check"]');
  if (text) text.innerHTML = html;
  if (btn) btn.hidden = !linked;
  if (box) box.toggleAttribute("data-checked", !!done);
}
/** Ticks Build items whose files are in the learner's public repo, and says what was found.
    Each item is ticked only the first time its file is found, so a learner who unticks it
    keeps it unticked. It never unticks: a missing file may just not be pushed yet. */
function syncRepo(force) {
  $$(".check.is-found").forEach(function (el) { el.classList.remove("is-found"); });
  if (!repoName()) {
    setRepoStatus('Add your repo on the <a href="' + ROOT + 'progress.html#repo">progress page</a> to commit your answers in one click and, if it is public, tick these from what you have pushed.', false, true);
    return;
  }
  setRepoStatus(esc("Checking " + repoName() + "\u2026"), true, false);
  checkRepo(force).then(function (check) {
    // Null when a newer check or another repo superseded this one: that one reports.
    if (!check) return;
    $$(".check.is-found").forEach(function (el) { el.classList.remove("is-found"); });
    var s = cw(c.id), found = 0, added = 0, marked = 0;
    (c.repoPaths || []).forEach(function (p, j) {
      if (!hasPath(check, p)) return;
      found++;
      var input = $('input[data-check="repo:' + j + '"]');
      if (input) input.closest(".check").classList.add("is-found");
      // Saved only when something changes, so a redraw from another tab can not ping-pong.
      if (s.found && s.found[p]) return;
      s.found = s.found || {}; s.found[p] = dayKey(); marked++;
      if (!(s.repo && s.repo[j])) { s.repo = s.repo || {}; s.repo[j] = true; if (input) input.checked = true; added++; }
    });
    if (marked) { if (added) bump(); save(); }
    if (added) toast("Found " + plural(added, "file") + " in your repo");
    var checkable = (c.repoPaths || []).filter(Boolean).length;
    setRepoStatus(esc(describe(check) + (check.found && checkable ? " " + found + " of " + checkable + " files for this chunk are there." : "")), true, true);
  });
}
/** Opens GitHub to commit this chunk's answers as retrieval/<id>.md: a new file the first
    time, else the existing file for editing, with the answers copied to paste over it.
    For a public repo the file list decides. For a private one the site can only remember
    that it opened GitHub for this repo before, which is the best guess it has. */
function commitAnswers() {
  if (!repoName()) { location.href = ROOT + "progress.html#repo"; return; }
  var path = "retrieval/" + c.id + ".md", text = answersMarkdown(), s = cw(c.id);
  var check = lastCheck(), repo = repoName();
  var exists = check && check.found ? hasPath(check, path) : !!(s.opened && s.opened[repo]);
  var link = newFileUrl(path, text);
  // Copied first, while this page still has focus, then GitHub opens in the same click so
  // pop-up blockers allow it.
  var copied = exists || !link.filled ? copyNow(text) : true;
  var w = window.open(exists ? editFileUrl(path) : link.url, "_blank");
  if (w) w.opener = null;
  if (w) {
    s.opened = s.opened || {}; s.opened[repo] = dayKey(); save();
    // Read the repo again next time, to see whether the commit happened.
    forgetCheck();
  }
  var pull = " Run git pull before your next push.";
  if (!w) toast("Your browser blocked the GitHub tab. Allow pop-ups for this site and try again.", "err");
  else if (!copied) toast("Opened GitHub, but your answers could not be copied. Use Copy my answers, then paste them there." + pull);
  else toast((exists ? "Answers copied. Paste them over the file on GitHub, then commit. If GitHub says it does not exist, create it instead." :
    link.filled ? "Opened GitHub. Check the file, then press Commit changes." : "Answers copied. Paste them into the new file on GitHub, then commit.") + pull);
}

export function refresh() {
  if (!c) return;
  var s = cs(c.id), n = stepsDone(c), done = s.s === "done";
  STEPS.forEach(function (st, i) {
    var d = stepDone(c, st.id);
    $$('[data-stp="' + st.id + '"]').forEach(function (a) {
      a.classList.toggle("is-done", d);
      a.querySelector(".stp-dot").innerHTML = d ? icon("check") : String(i + 1);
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
  var f = $("#finish"); if (f) f.innerHTML = finishHtml();
}

function finishHtml() {
  var s = cs(c.id), n = stepsDone(c), next = neighbour(c.id, 1);
  var ms = MILESTONES.filter(function (m) { return m.chunk === c.id; })[0];
  if (s.s === "done") {
    var cards = (c.quiz || []).length, due = dueCards().length;
    return '<div class="finish-card is-done">' + '<div class="finish-badge">' + icon("check") + "</div>" +
      "<h2>Chunk " + esc(c.id) + " complete</h2>" +
      "<p>" + (s.done ? "Finished on " + fmtDay(s.done) + ". " : "") + (cards ? plural(cards, "recall card") + " joined your spaced review queue." : "") + "</p>" +
      (ms ? '<p class="ms-line">' + icon("trophy") + "Milestone " + ms.n + ": " + esc(ms.title) + (state.milestones[ms.id] ? " achieved" : "") + "</p>" : "") +
      '<div class="finish-actions">' +
      (next ? '<a class="btn btn-primary btn-lg" href="' + esc(chunkHref(next.id)) + '">Up next: ' + esc(next.id + " " + next.title) + icon("arrowRight") + "</a>" : '<a class="btn btn-primary btn-lg" href="' + ROOT + 'progress.html">See your progress' + icon("arrowRight") + "</a>") +
      (due ? '<a class="btn btn-ghost" href="' + ROOT + 'review.html">' + icon("cards") + "Review " + plural(due, "card") + "</a>" : "") +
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

/** Marks Learn as done once the reader reaches its end, and highlights the step in view. */
function watch() {
  observers.forEach(function (o) { o.disconnect(); });
  observers = [];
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

function complete() {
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
function answersMarkdown() {
  var s = cs(c.id), lines = ["# " + c.id + " " + c.title + ": retrieval", "", "Answered from memory on " + dayKey() + ".", ""];
  (c.quiz || []).forEach(function (qa, i) {
    lines.push("## " + (i + 1) + ". " + qa.q, "", ((s.ans && s.ans[i]) || "_No answer yet._").trim(), "");
    if (s.grade && s.grade[i]) lines.push("Self-grade: " + ({ got: "nailed it", partly: "partly", missed: "missed it" })[s.grade[i]], "");
  });
  return lines.join("\n");
}
/** Shows a model answer, but nudges the learner to try first if the box is empty. */
function reveal(el) {
  var i = Number(el.getAttribute("data-i"));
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
function grade(el) {
  var i = Number(el.getAttribute("data-i")), s = cw(c.id);
  s.grade = s.grade || {}; s.grade[i] = el.getAttribute("data-grade"); bump(); save();
  var card = $('.qcard[data-q="' + i + '"]');
  card.className = "qcard is-revealed is-graded grade-" + s.grade[i];
  $$(".gbtn", card).forEach(function (b) { var on = b.getAttribute("data-grade") === s.grade[i]; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
  if (stepDone(c, "recall")) toast("Self-check done. Answers saved in this browser.");
}

export var actions = {
  focus: function () { state.prefs.focus = !document.body.classList.contains("focus-mode"); setFocus(state.prefs.focus); save(); },
  reveal: reveal,
  grade: grade,
  "copy-answers": function () { writeClipboard(answersMarkdown(), function () { toast("Answers copied as Markdown"); }); },
  complete: complete,
  "commit-answers": commitAnswers,
  "repo-check": function () { syncRepo(true); },
  uncomplete: function () { var s = cw(c.id); s.s = "active"; delete s.done; save(); toast("Marked as not done"); }
};

export function init() {
  if (!c) return;
  document.addEventListener("change", function (e) {
    var key = e.target.getAttribute && e.target.getAttribute("data-check");
    if (!key) return;
    var p = key.split(":"), s = cw(c.id), before = stepsDone(c);
    if (p[0] === "reviewed") s.reviewed = e.target.checked;
    else { s[p[0]] = s[p[0]] || {}; s[p[0]][p[1]] = e.target.checked; if (!e.target.checked) delete s[p[0]][p[1]]; }
    bump(); save();
    if (stepsDone(c) > before && stepsDone(c) === STEPS.length && s.s !== "done") toast("All five steps done. Mark the chunk complete below.");
  });
  // Answers are saved as you type, without redrawing the page.
  var timer = null;
  document.addEventListener("input", function (e) {
    var i = e.target.getAttribute && e.target.getAttribute("data-ans");
    if (i === null || i === undefined) return;
    var value = e.target.value, s = cw(c.id);
    s.ans = s.ans || {}; s.ans[i] = value;
    clearTimeout(timer);
    // Written again into whatever state is current then, in case another tab saved meanwhile.
    timer = setTimeout(function () { var t = cw(c.id); t.ans = t.ans || {}; t.ans[i] = value; persist(); }, 300);
  });
}
