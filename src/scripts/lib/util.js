/* Small helpers with no knowledge of the course: DOM queries, dates and durations. */

export function $(sel, root) { return (root || document).querySelector(sel); }
export function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
export function plural(n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); }

function pad(n) { return (n < 10 ? "0" : "") + n; }
export function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
export function parseDay(k) { var p = String(k).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
export function addDays(k, n) { var d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }
export function daysBetween(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); }

var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDay(k) { var d = parseDay(k); return d.getDate() + " " + MONTHS[d.getMonth()]; }
export function relDay(k) {
  var n = daysBetween(dayKey(), k);
  if (n <= 0) return n === 0 ? "today" : "overdue";
  if (n === 1) return "tomorrow";
  if (n < 14) return "in " + n + " days";
  return fmtDay(k);
}

/** "60 to 75 minutes" is 67.5; a single number is itself. */
export function parseMins(t) {
  var m = String(t).match(/(\d+)(?:\s*to\s*(\d+))?/);
  if (!m) return 60;
  return m[2] ? (Number(m[1]) + Number(m[2])) / 2 : Number(m[1]);
}
export function fmtMins(m) {
  m = Math.round(m);
  if (m < 60) return m + "m";
  var h = Math.floor(m / 60), r = m % 60;
  return h + "h" + (r ? " " + r + "m" : "");
}

export function reducedMotion() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
