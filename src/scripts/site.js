/* The interactive parts of every page, in one bundle. Astro builds the pages, with the course
   index embedded as JSON (see src/lib/course.ts, getCourseIndex); this adds saved progress,
   kept in localStorage (see lib/store.js), and handles events. The page modules draw or fill
   in their page; chrome.js handles the frame they share. */
import { addDays, dayKey } from "./lib/util.js";
import { PAGE, chunks } from "./lib/course.js";
import { cs, ensureCards, isDone, onRefresh, persist } from "./lib/store.js";
import { applyTheme, legacyRedirect, onHash, refreshChrome, startChrome } from "./chrome.js";
import * as home from "./pages/home.js";
import * as chunk from "./pages/chunk.js";
import * as review from "./pages/review.js";
import * as progress from "./pages/progress.js";

/* The guide and the not found page are built whole by Astro and need nothing of their own. */
var PAGES = { home: home, chunk: chunk, review: review, progress: progress };
var page = PAGES[PAGE] || { render: function () {}, refresh: function () {}, actions: {} };

applyTheme();
if (!legacyRedirect()) {
  // Cards for chunks finished before review existed (or imported) are due the day after they were done.
  chunks.forEach(function (c) { if (isDone(c.id)) ensureCards(c, addDays(cs(c.id).done || dayKey(), 1)); });
  persist();
  onRefresh("chrome", refreshChrome);
  onRefresh("page", function () { page.refresh(); });
  if (page.init) page.init();
  page.render();
  startChrome(page);
  if (PAGE === "chunk" && location.hash) setTimeout(onHash, 0);
  else if (location.hash) onHash();
  document.body.setAttribute("data-ready", "true");
}
