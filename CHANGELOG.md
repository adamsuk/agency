# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- 2026-12-19: Every chunk has its own page at `chunks/<id>/`, and the chunk pages and the guide are built ahead of time by Astro components. They load without waiting for the course data and can be read without JavaScript. Code is highlighted at build time by Shiki, with light and dark themes. The page frame (top bar, tab bar and dialogs) is built ahead of time on every page.
- 2026-12-19: Astro build for the learning site. The course content is checked against a schema at build time (`src/content.config.ts`), and the build also checks that `chunkOrder`, the chunk files, modules and stage gates fit together (`src/lib/course.ts`). A broken chunk now fails the build with the file and the problem instead of breaking the live site.
- 2026-12-19: `package.json` with `npm run dev`, `build`, `preview` and `test`, and a "Moving to Astro" plan in the README.
- 2026-12-19: Complete UX overhaul of the learning site, built around the course's own method. A home dashboard with a resume card, streak, reviews due, next milestone and this week's plan. A learning path timeline with per-module progress. Guided chunk pages with five steps (Learn, Recall, Build, Check, Review), recall questions answered from memory before the answer is shown and then self-graded, checklists for repo files and the definition of done, and a finish panel. A spaced review page with interleaved cards at about 1, 7 and 21 days. A progress page with an activity heatmap, milestones, the 12 week plan tied to a start date, and export, import and reset. A guide page for the reference material. A search palette, keyboard shortcuts, light, dark and system themes, focus mode and a phone layout with a bottom tab bar.
- 2026-12-19: Browser tests in `test/e2e.js`, run in the workflow with Playwright.
- 2026-12-18: Static learning site in `site/` with the full AI agents and agentic systems course: 10 modules, 38 chunks, reviewer prompts, stage gates, the REVIEWER.md instructions, the how-this-teaches section and all source links. Content lives in JSON files under `site/data/`.
- 2026-12-18: Contents sidebar with module and chunk navigation, a URL hash per chunk, progress checkboxes saved in localStorage, copy buttons on code blocks and prompts, and a mobile layout.
- 2026-12-18: GitHub Actions workflow `.github/workflows/pages.yml` that deploys `site/` to GitHub Pages on push to `main`.

### Changed

- 2026-12-19: `app.js` fills in saved progress on the built chunk pages (ticks, answers, grades, prerequisite warnings, step status and the finish panel) instead of drawing them, and no longer draws the guide or the page frame. The hand-written highlighter is gone. Steps, approaches, milestones and icons moved to `src/lib/method.js`, shared by the pages and `app.js`. Links in `app.js` start at the site root so they work from chunk pages. Old `chunk.html?id=` links, and old `index.html#chunk-` links, now open the chunk's own page and keep the step.
- 2026-12-19: Browser tests cover the new chunk addresses, old links with a step, and reading chunk pages and the guide without JavaScript.
- 2026-12-19: Fixes from the independent review of the Astro build: the CSS is built for named browsers, so the blur behind the top bar, step bar and tab bar works again outside Safari and the phone layout still works on Safari before 16.4; text in the content is checked without being trimmed, so code blocks keep their indentation; links in the content must be http or https; the README notes when to change `BASE_PATH`. A browser test checks the blur survives the build.
- 2026-12-19: The site moved from `site/` into an Astro project: content to `src/content/`, `app.js` to `src/scripts/`, styles to `src/styles/global.css`, the favicon to `public/`, and the five HTML pages to `src/pages/` with one shared layout. Astro bundles and minifies the script and styles. URLs, saved progress and behaviour are unchanged.
- 2026-12-19: The workflow builds the site once for the GitHub Pages path, runs the browser tests against that build, and deploys the same build. The separate JSON and chunk file checks were replaced by the build's schema checks, which no longer expect exactly 38 chunks.
- 2026-12-19: Browser tests moved to `test/e2e.cjs` and run against the build in `dist/`, under a base path if `BASE_PATH` is set. The lookbehind check now reads the bundled script.
- 2026-12-19: Fixes from review: importing a file that is not a progress export is rejected and a real import asks before replacing progress; imported values are validated so they can not inject markup; open tabs pick up each other's saves instead of overwriting them; bash highlighting no longer uses a regex lookbehind, which broke chunk pages on Safari before 16.4; arrow keys inside code blocks no longer change chunk; past week 12 the plan counts unfinished chunks as behind; focus mode no longer hides the course map menu on phones.
- 2026-12-19: Progress is now stored under `agency-learning-v2` and includes answers, step ticks, review cards and activity. Progress from the earlier version is migrated. Old `index.html#` section links now open the guide or progress page. The fake DOM test `test/contents.js` was replaced by the browser tests.
- 2026-12-18: README rewritten to describe the site, its file structure, how to edit the content and how deployment works.
- 2026-12-18: Workflow now validates the site on every pull request and push (JSON parses, all 38 chunk files load, no em or en dashes) and uploads a downloadable `site-preview` artifact. Deployment to GitHub Pages runs only on push to `main` or by hand, and only when the repo is public, so runs stay green while it is private.
- 2026-12-18: README now explains how to preview the site locally or from the `site-preview` artifact, and has a "Going live" checklist for making the repo public and enabling Pages.
- 2026-12-18: index.html is now an overview and contents page listing modules and chunks. Each chunk has its own page at `chunk.html?id=<id>` with previous/next links, a Back to contents link and the chunk in the page title. Old `index.html#chunk-<id>` links redirect there. Progress checkboxes still work and the contents list shows ticks.
