/* The learner's own GitHub repo, such as scott/agents-learning. The site never signs in to
   GitHub: it opens github.com pages for the learner to commit on, and, if the repo is public,
   reads its file list from the GitHub API, which needs no key for public repos. */
import { state } from "./store.js";
import { chunks } from "./course.js";

var API = "https://api.github.com/repos/";
var WEB = "https://github.com/";
/** The last check is kept here, apart from progress, so it is never exported or synced. */
export var CACHE_KEY = "agency-repo-files";
/** GitHub allows 60 requests an hour without a key, so a list is reused for 10 minutes. */
var FRESH_MS = 10 * 60 * 1000;
/** After an error, wait a minute before asking again. */
var RETRY_MS = 60 * 1000;
/** Longer links risk being cut off by the browser or GitHub. */
var MAX_URL = 7000;

export function repoName() { return state.prefs.repo || ""; }

/** Every path the site asks about: each Build item and each chunk's retrieval answers. Only
    these are kept from the file list, so a big repo can not fill the browser's storage. */
function wanted() {
  var out = [];
  chunks.forEach(function (c) {
    (c.repoPaths || []).forEach(function (p) { if (p) out.push(p); });
    out.push("retrieval/" + c.id + ".md");
  });
  return out;
}
function matches(all, path) {
  if (path.slice(-1) === "/") return all.some(function (p) { return p.indexOf(path) === 0 && p !== path; });
  return all.indexOf(path) !== -1;
}

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { return null; }
}
function writeCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) { /* storage unavailable */ }
}
/** The last answer for the current repo, or null. */
export function lastCheck() {
  var c = readCache();
  return c && c.repo === repoName() ? c : null;
}
export function forgetCheck() { try { localStorage.removeItem(CACHE_KEY); } catch (e) { /* ignore */ } }
/** Notes a file the learner has just committed, so the next commit edits it. */
export function noteCommitted(path) {
  var c = lastCheck();
  if (c && c.found && c.found.indexOf(path) === -1) { c.found.push(path); writeCache(c); }
}

function getJson(url) {
  return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (res) {
    if (res.ok) return res.json();
    var err = new Error(String(res.status));
    err.status = res.status;
    err.reset = Number(res.headers.get("x-ratelimit-reset")) || 0;
    err.limited = res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0");
    throw err;
  });
}

/** Resolves to the check for the current repo: { repo, at, branch, found, total, truncated }
    or { repo, at, error }, where error is notfound (missing or private), empty, limit, refused
    or failed. Null when no repo is linked, or when the repo changed while it was being read. */
export function checkRepo(force) {
  var repo = repoName();
  if (!repo) return Promise.resolve(null);
  var c = lastCheck();
  if (!force && c && Date.now() - c.at < (c.error ? RETRY_MS : FRESH_MS)) return Promise.resolve(c);
  var at = Date.now(), branch = "main";
  return getJson(API + repo)
    .then(function (info) {
      branch = info.default_branch || "main";
      return getJson(API + repo + "/git/trees/" + encodeURIComponent(branch) + "?recursive=1");
    })
    .then(function (j) {
      var all = (j.tree || []).filter(function (t) { return t.type === "blob"; }).map(function (t) { return t.path; });
      return { repo: repo, at: at, branch: branch, found: wanted().filter(function (p) { return matches(all, p); }), total: all.length, truncated: !!j.truncated };
    })
    .catch(function (err) {
      var error = err.limited ? "limit" : err.status === 404 ? "notfound" : err.status === 409 ? "empty" : err.status === 403 || err.status === 451 ? "refused" : "failed";
      return { repo: repo, at: at, branch: branch, error: error, reset: err.reset || 0 };
    })
    .then(function (result) {
      // Linked to another repo meanwhile: this answer is about the old one.
      if (result.repo !== repoName()) return null;
      writeCache(result);
      return result;
    });
}

/** True if the check found the file, or files in the folder for a path ending in /. */
export function hasPath(check, path) {
  return !!(check && check.found && path && check.found.indexOf(path) !== -1);
}

function branchOf() { var c = lastCheck(); return (c && c.branch) || "main"; }
export function repoUrl() { return WEB + repoName(); }
/** github.com's new file page with the name and text filled in, or with only the name if the
    text would make the link too long (the caller then copies the text instead). */
export function newFileUrl(path, text) {
  var base = WEB + repoName() + "/new/" + encodeURIComponent(branchOf()) + "?filename=" + encodeURIComponent(path);
  var full = base + "&value=" + encodeURIComponent(text);
  return { url: full.length <= MAX_URL ? full : base, filled: full.length <= MAX_URL };
}
export function editFileUrl(path) {
  return WEB + repoName() + "/edit/" + encodeURIComponent(branchOf()) + "/" + path.split("/").map(encodeURIComponent).join("/");
}

function clock(secs) { var d = new Date(secs * 1000); return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); }
/** A sentence about the last check, for the learner. */
export function describe(check) {
  if (!repoName()) return "";
  if (!check) return "Not checked yet.";
  if (check.found) {
    return "Read " + check.repo + " (" + check.total + " files" + (check.branch && check.branch !== "main" ? ", branch " + check.branch : "") + ")." +
      (check.truncated ? " It is too big for GitHub to list in full, so some files may be missed." : "");
  }
  return {
    notfound: "Could not read " + check.repo + ". It may be private, which is fine: commit links still work, but files can not be checked.",
    empty: check.repo + " has no commits yet.",
    limit: "GitHub's limit for checks without signing in was reached. Try again " + (check.reset ? "after " + clock(check.reset) : "in an hour") + ".",
    refused: "GitHub refused to list " + check.repo + ".",
    failed: "Could not reach GitHub just now. Try again in a minute."
  }[check.error] || "";
}
