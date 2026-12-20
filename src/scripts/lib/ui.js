/* Markup and effects shared by more than one page: progress rings, status icons, stat tiles,
   toasts, confetti and the clipboard. */
import { STEPS, esc, icon } from "../../lib/method.js";
import { $, reducedMotion } from "./util.js";
import { ROOT } from "./course.js";
import { status, stepsDone } from "./store.js";

export function ringSvg(pct, cls) {
  return '<svg class="ring ' + (cls || "") + '" viewBox="0 0 36 36" aria-hidden="true"><circle class="ring-bg" cx="18" cy="18" r="15.5"/>' +
    '<circle class="ring-fg" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="' + pct + ' 100"/></svg>';
}
/** A tick for done, a part-filled ring for started, nothing for new. */
export function statusIcon(st, pct) {
  if (st === "done") return icon("check");
  if (st === "active") return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".25"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.4" pathLength="100" stroke-dasharray="' + Math.max(8, pct) + ' 100" transform="rotate(-90 12 12)" stroke-linecap="round"/></svg>';
  return "";
}
/** The status icon for a chunk, from its saved progress. */
export function chunkIcon(c) { return statusIcon(status(c), stepsDone(c) / STEPS.length * 100); }
export function statTile(iconName, value, label, extra, cls) {
  return '<div class="stat ' + (cls || "") + '">' + icon(iconName) + '<div><b>' + value + "</b><span>" + label + "</span>" + (extra || "") + "</div></div>";
}
/** Matches src/components/Footer.astro. */
export function footer() {
  return '<footer class="footer"><p>Put together for Scott on 18 Dec 2026. Explanations are written for this course; follow the go deeper links for the original sources.</p>' +
    '<p><a href="' + ROOT + 'guide.html">Guide</a> \u00b7 <a href="' + ROOT + 'progress.html">Your progress</a> \u00b7 <button class="linkbtn" type="button" data-action="help">Keyboard shortcuts</button></p></footer>';
}

export function toast(msg, kind) {
  var box = $("#toasts"); if (!box) return;
  var t = document.createElement("div");
  t.className = "toast" + (kind ? " toast-" + kind : "");
  t.innerHTML = icon(kind === "win" ? "sparkles" : "check") + "<span>" + esc(msg) + "</span>";
  box.appendChild(t);
  setTimeout(function () { t.classList.add("out"); }, 2600);
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);
}
export function confetti() {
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
/** Copies at once, while the page has focus, and says whether it worked. */
export function copyNow(text) {
  var ta = document.createElement("textarea"), ok = false;
  ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}
export function writeClipboard(text, done) {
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
