/* The learner's own GitHub repo, such as scott/agents-learning. The site never signs in to
   GitHub: it opens github.com pages for the learner to commit on, and, if the repo is public,
   reads its file list from the GitHub API, which needs no key for public repos. */
import { state } from "./store.js";

var API = "https://api.github.com/repos/";
var WEB = "https://github.com/";
/** The file list is kept here, apart from progress, so it is never exported or synced. */
export var CACHE_KEY = "agency-repo-files";
/** GitHub allows 60 requests an hour without a key, so the list is reused for 10 minutes. */
var FRESH_MS = 10 * 60 * 1000;
/** Longer links risk being cut off by the browser or GitHub. */
var MAX_URL = 7000;

export function repoName() { return state.prefs.repo || ""; }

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

/** Resolves to { repo, at, paths } or { repo, at, error }, where error is notfound (missing
    or private), empty, limit (rate limited) or offline. Null when no repo is set. */
export function checkRepo(force) {
  var repo = repoName();
  if (!repo) return Promise.resolve(null);
  var c = lastCheck();
  if (!force && c && c.error !== "offline" && Date.now() - c.at < FRESH_MS) return Promise.resolve(c);
  var at = Date.now();
  return fetch(API + repo + "/git/trees/HEAD?recursive=1", { headers: { Accept: "application/vnd.github+json" } })
    .then(function (res) {
      if (res.ok) {
        return res.json().then(function (j) {
          var paths = (j.tree || []).map(function (t) { return t.type === "tree" ? t.path + "/" : t.path; });
          return { repo: repo, at: at, paths: paths };
        });
      }
      if (res.status === 404) return { repo: repo, at: at, error: "notfound" };
      if (res.status === 409) return { repo: repo, at: at, error: "empty" };
      if (res.status === 403 || res.status === 429) return { repo: repo, at: at, error: "limit" };
      return { repo: repo, at: at, error: "offline" };
    })
    .catch(function () { return { repo: repo, at: at, error: "offline" }; })
    .then(function (result) { writeCache(result); return result; });
}

/** True if the repo has the file, or anything in the folder for a path ending in /. */
export function hasPath(check, path) {
  if (!check || !check.paths || !path) return false;
  if (path.slice(-1) === "/") return check.paths.some(function (p) { return p.indexOf(path) === 0 && p !== path; });
  return check.paths.indexOf(path) !== -1;
}

export function repoUrl() { return WEB + repoName(); }
/** github.com's new file page with the name and text filled in, or with only the name if the
    text would make the link too long (the caller then copies the text instead). */
export function newFileUrl(path, text) {
  var base = WEB + repoName() + "/new/main?filename=" + encodeURIComponent(path);
  var full = base + "&value=" + encodeURIComponent(text);
  return { url: full.length <= MAX_URL ? full : base, filled: full.length <= MAX_URL };
}
export function editFileUrl(path) { return WEB + repoName() + "/edit/main/" + path.split("/").map(encodeURIComponent).join("/"); }

/** A sentence about the last check, for the learner. */
export function describe(check) {
  if (!repoName()) return "";
  if (!check) return "Not checked yet.";
  if (check.paths) return "Found " + check.paths.filter(function (p) { return p.slice(-1) !== "/"; }).length + " files in " + check.repo + ".";
  return {
    notfound: "Could not read " + check.repo + ". It may be private, which is fine: commit links still work, but files can not be checked.",
    empty: check.repo + " has no commits yet.",
    limit: "GitHub's limit for checks without signing in was reached. Try again in an hour.",
    offline: "Could not reach GitHub. Check your connection and try again."
  }[check.error] || "";
}
