# agency

Structured learning path for AI agents and agentic systems. Curated curriculum pulling the best from Stanford CS329Z, Hugging Face, LangChain, Anthropic, Microsoft and more, with clear source signposting.

## The learning site

The course is published as a static site on GitHub Pages, built with [Astro](https://astro.build/). The course content lives in JSON files that Astro checks against a schema at build time, so a broken chunk fails the build instead of breaking the live site. The home page, the course map, each chunk page and the guide are built ahead of time, with code highlighted at build time, so their content shows straight away and can be read without JavaScript (with the model answers shown). Every page also carries a small index of the course as JSON (about 8 KB gzipped), so nothing else is fetched. The script in `src/scripts/` then adds saved progress and the interactive parts, and draws the review and progress pages, which depend entirely on saved progress. Anything typed or ticked before the script runs is kept, and if the script fails to load the built pages stay readable.

What the site includes:

- **Home page.** First-time visitors get a landing page that explains the course: what it is and the method (learn, recall, build, review), why it exists, who it is and is not for, what you will be able to do after each module, how a chunk works, the three milestones, the time it takes, and the free sources it is built on, with a start button at the top and bottom. Returning learners see a dashboard instead. Their dashboard has a resume card that opens the next unfinished step, a progress ring, a day streak, the number of review cards due, the next milestone and, once a start date is set, this week's chunks with an on track or behind flag.
- **Learning path.** All 10 modules as a timeline, each with its goal, a segmented progress bar, time left, and every chunk with its status, learning approach tag and time. Stage gates and milestone gates sit after the chunk they follow.
- **Guided chunk pages**, each with its own address such as `chunks/2.2/`. A header with the objective, prerequisites (linked, with a warning if they are not done yet) and the learning approach explained. Then five steps, with a sticky step bar and a side rail that tick off as you go:
  1. Learn: the explanation, key ideas, highlighted code and the example.
  2. Recall: answer each self-check question from memory in a text box before the model answer is shown, then grade yourself. Answers can be copied as Markdown for `retrieval/<id>.md`.
  3. Build: the repo files as a checklist, plus the commit commands.
  4. Check: the definition of done as a checklist.
  5. Review: the reviewer prompt, a "my reviewer gave a pass" tick, any stage gate prompt and the go deeper links.
  A finish panel marks the chunk done (with a small celebration), adds its questions to the review queue and links to the next chunk. Previous and next links, and the left and right arrow keys, move between chunks. Focus mode hides the course map.
- **Spaced review** (`review.html`). Every finished chunk's questions come back at about 1, 7 and 21 days (then 60 and 120), mixed across chunks so you practise choosing the right idea. Grade each card as missed, partly or nailed it; the buttons show when it will come back. A two week forecast shows what is coming, and a practice mode works even when nothing is due.
- **Progress** (`progress.html`). Stats, an activity heatmap, milestones, progress by module, the 12 week schedule tied to your start date, your learning repo, and export, import and reset.
- **Your learning repo.** On the progress page, a learner links their `agents-learning` repo on GitHub (typing just their username is enough). The site never signs in to GitHub and holds no keys:
  - "Commit to GitHub" in a chunk's Recall step opens github.com's new file page with `retrieval/<id>.md` and the answers filled in, and the learner presses Commit there. If the file is already in the repo, it opens the file for editing with the answers copied. For a public repo the file list decides, read again after each commit; for a private one the site can only remember that it opened GitHub for that repo before. Because this commits on GitHub, the learner runs `git pull` before their next push from their own clone; the site says so.
  - If the repo is public, the site reads its file list from the GitHub API, which needs no key for public repos, and ticks the Build items whose files are there, marked "found in your repo". Each item is ticked only the first time its file is found, so a learner who unticks it keeps it unticked, and a missing file never unticks anything. It reads the repo's default branch, and commit links use that branch (`main` until the repo has been read). Only the paths the course asks about are kept from the list, so a big repo can not fill the browser's storage. The answer is reused for 10 minutes (1 minute after an error), because GitHub allows 60 requests an hour without a key. Shared files (`README.md`, `reviews/revisit.md`) and work in the milestone repos are not checked.
  - The guide and chunk 0.1 ask for a public repo, so this works for most learners. A learner who keeps it private still gets commit links; the site says it can not read the repo, and Build items are ticked by hand.
- **Guide** (`guide.html`). How this works, using your own agentic reviewer with the full `REVIEWER.md`, how the course teaches (each approach with the chunks that use it), the learning repo layout, the schedule and every resource.
- **Everywhere.** A course map sidebar with per-chunk status, a search palette (press `/` or Ctrl K) over chunks, pages and actions, keyboard shortcuts (press `?`), light, dark and system themes, copy buttons on all code and prompts, and a phone layout with a slide-out course map and a bottom tab bar.
- Old links still work: `chunk.html?id=2.2` and `index.html#chunk-2.2` open the chunk's page, keeping a step such as `#recall`, and old section links such as `index.html#schedule` open the guide.

Progress, answers, review cards and preferences (including the linked repo) are saved in the browser with localStorage under `agency-learning-v2`. The last file list read from the repo is kept apart, under `agency-repo-files`, so it is not exported. Progress saved by the earlier version of the site is migrated automatically.

## File structure

```
src/
  pages/              one file per page
    index.astro       home page: landing and learning path (index.html)
    chunks/[id]/index.astro   one page per chunk (chunks/2.2/)
    chunk.astro       old chunk.html?id=2.2 links, sent on to chunks/2.2/
    404.astro         page not found, served by GitHub Pages for unknown addresses
    review.astro      spaced review (review.html)
    progress.astro    stats, activity, milestones, plan and data export (progress.html)
    guide.astro       how the course works and every resource (guide.html)
  layouts/Base.astro  the page shell shared by every page, with the course index as JSON
  components/
    Chrome.astro      top bar, course map, tab bar and dialogs
    HomePage.astro    the first-visit landing and the learning path, before any progress
    ChunkPage.astro   a chunk's header, five steps and pager
    GuidePage.astro   the guide
    CodeCard.astro    a code block, highlighted at build time by Shiki
  lib/
    method.js         steps, learning approaches, milestones and icons, shared with the scripts
    paths.ts          links within the site, under the base path
    view.ts           small helpers for drawing chunks
  scripts/            the interactive parts, bundled into one script for every page
    site.js           the entry point: picks the page module and starts it
    chrome.js         the page frame: course map progress, theme, search, shortcuts, sync between tabs
    lib/store.js      saved progress in localStorage, review cards and streaks
    lib/course.js     reads the course index from the page, and helpers about the course
    lib/ui.js         markup and effects shared by pages: rings, tiles, toasts, confetti
    lib/repo.js       the learner's GitHub repo: commit links and reading a public repo's files
    lib/util.js       DOM, date and duration helpers
    pages/            one module per page: home, chunk, review and progress
  styles/global.css   design system, light and dark themes, mobile layout
  content/
    course.json       modules, chunk order, reviewer instructions, stage gates, schedule, resource lists
    chunks/
      0.1.json        one file per chunk, named by chunk id
      1.1.json
      ...
  content.config.ts   the schema every chunk and course.json must match
  lib/course.ts       loads the course, checks the files fit together and builds the course index
public/favicon.svg    copied to the site as it is
test/unit/            unit tests for the libraries in src/lib and src/scripts/lib
test/components/      component tests: each page part rendered with Astro's Container API
test/content/         checks across the whole course content
test/e2e.cjs          browser tests, run against the build
vitest.config.ts      settings for the unit, component and content tests
astro.config.mjs      Astro settings, including the base path for GitHub Pages
.github/workflows/pages.yml   builds, checks and tests the site, uploads a preview, and deploys to Pages from main
CHANGELOG.md
```

## Editing the content

- To change a chunk, edit its file in `src/content/chunks/`, for example `src/content/chunks/2.2.json`. Each file holds the chunk's text, code, repo steps, definition of done, self-check questions, reviewer prompt and links.
- To add a chunk, create `src/content/chunks/<id>.json` in the same shape, then add its id to `chunkOrder` in `src/content/course.json`, in the position where it should appear. Set its `mod` to the module it belongs to.
- To change modules, the schedule, stage-gate prompts, `REVIEWER.md` text or resource lists, edit `src/content/course.json`. A stage gate appears after the chunk whose id matches its `after` field.
- The guide sections (How this works, Using your own agentic reviewer, How this course teaches, Your GitHub learning repo) are written in `src/components/GuidePage.astro`. The five steps, the milestones and the learning approach descriptions are in `src/lib/method.js`, which both the pages and the scripts use. Each chunk's `approach` text is matched to one of the approaches by keyword to choose its coloured tag.

Run `npm run build` after editing to check your changes. The build stops with a message naming the file and the problem if:

- a chunk is missing a field, has a field of the wrong type, or has a field the schema does not know (usually a typo, such as `reveiwPrompt`)
- a code block uses a language other than python, bash, json, markdown or text, or a link is not a full URL
- `chunkOrder` lists a chunk that has no file, or a chunk file is not in `chunkOrder`
- a chunk's `id` does not match its file name, or its `mod` is not a module in `course.json`
- a stage gate comes after a chunk that does not exist, or a module has no chunks

Then run `npm run test:unit`. The content tests catch what the schema cannot: a review prompt or definition of done asking for a file no chunk has told the learner to create, a review prompt that no longer matches its chunk's Build and done lists, a prerequisite naming a later chunk, a chunk missing from the 12 week plan, a commit command that leaves out a file, a code block that does not parse, and so on. The failing test names the chunk and the problem.

To add a new field to chunks, add it to the schema in `src/content.config.ts` first.

## Working on the site

You need Node 22.23.4 or later (`.nvmrc` has the major version). Then:

```sh
npm install
npm run dev
```

Open http://localhost:4321/. The page reloads as you edit content, styles or scripts.

To check the built site, as it will be deployed:

```sh
npm run build
npm run preview
```

You can also download the built site from a pull request's checks:

1. Open the pull request and go to its Checks tab, or open the workflow run from the checks list at the bottom of the Conversation tab.
2. Open the "Build and deploy learning site" run.
3. In the Artifacts section at the bottom of the run summary, download `site-preview`.
4. CI builds the site for `/agency/`, the path GitHub Pages serves it from, so serve it from that path: unzip it into a folder called `agency`, run `python3 -m http.server 8000` in the folder that contains `agency`, and open http://localhost:8000/agency/.

## Tests

There are two kinds, and CI runs both on every pull request.

**Unit, component and content tests** (`npm run test:unit`, with [Vitest](https://vitest.dev/)) need no build or browser and take a few seconds:

- `test/unit/` covers the libraries: dates and durations, saved progress (repairing bad data, migration, step status, streaks, review card intervals and interleaving, the 12 week plan), reading chunk ids and prerequisites out of course text, the learning repo check (with GitHub faked) and the course cross-checks in `src/lib/course.ts`.
- `test/components/` renders the chunk page for every chunk, the home page, the guide, the page frame, code cards and icons with Astro's Container API, and checks what a learner sees: every step, question, Build and done item, the full reviewer prompt, links that go somewhere, labelled fields and no missing values or unknown icons.
- `test/content/` checks the course itself, beyond the schema. Every file path a review prompt, definition of done, stage gate or commit command asks for must be created by a Build item or code block in that chunk or an earlier one. It recognises paths under the repo's folders (notes, exercises, retrieval, reflections, reviews), common file types (such as .md, .py, .json, .sh, .ts and .yaml) and .env, Dockerfile and Makefile; a path it does not recognise is not checked (this is what caught REVIEWER.md, which every review asks for but no chunk set up). Commands in code blocks, such as `uv`, must be named under Before you start by then. It also checks that review prompts match their chunk, prerequisites and the 12 week plan name real, earlier chunks, every module ends with a stage gate, commit commands add every file, code blocks parse, links are https, times can be read and the writing follows the house style.

Both read the content through Astro's content collections, so a test sees exactly what the build does. A setup step (`test/helpers/sync-content.ts`) syncs the collections first, so the tests never read stale content.

**Browser tests** (`npm run test:e2e`): `test/e2e.cjs` drives the built site in Chromium: the home page and path, chunk steps and completion, recall nudges and grading, the review queue, progress, the guide, search, themes, old links, migration from the old progress format and the phone layout. It serves `dist/` itself.

To run everything locally:

```sh
npm install
npx playwright install chromium
npm run build
npm test
```

`npm run test:watch` reruns the unit, component and content tests as you edit code and tests. It reads the content as it was when it started, so restart it after editing `src/content`. The content tests parse the Python examples with `python3`, so Python 3 must be installed; without it they fail and say so. To test a build made for a base path, give the tests the same path, for example `BASE_PATH=/agency npm run build && BASE_PATH=/agency npm test`.

## Checks and deployment

`.github/workflows/pages.yml` has two jobs:

- **Validate site** runs on every pull request and push. It checks there are no em or en dashes and runs the unit, component and content tests, then builds the site for `/agency/`. The build checks all content against the schema, as described in [Editing the content](#editing-the-content). It then runs the browser tests in `test/e2e.cjs` against that build with Playwright and Chromium, and uploads it as the `site-preview` artifact.
- **Deploy to GitHub Pages** runs on every push to `main`, or when started by hand. It deploys the exact build that was tested, from the `site-preview` artifact. It is skipped if the repo is ever made private again, so runs stay green.

The workflow sets `BASE_PATH` to `/<repo name>`, which is right for a project site at https://adamsuk.github.io/agency/. If the site moves to a custom domain or a user site at the root, set `BASE_PATH` to `/` in the workflow.

The browsers the CSS is built for are set by `cssTarget` in `astro.config.mjs`. The CSS minifier adds the vendor prefixes those browsers need, so write only the standard property in `src/styles/global.css` (for example `backdrop-filter`, not `-webkit-backdrop-filter` as well).

## Moving to Astro

The site moved from hand-written JavaScript to Astro in phases, so it kept working at every step and the browser tests passed after each one. All phases are done.

1. **Done: Astro build.** Astro builds the site, the content is checked against a schema, and the five HTML pages share one layout. `app.js` and the styles were bundled and minified by Astro, unchanged. URLs, saved progress and behaviour stayed the same.
2. **Done: build content pages ahead of time.** The guide and each chunk's content are rendered by Astro components at build time, with code highlighted by Shiki, so the pages load fast and can be read without JavaScript. Each chunk has its own page, such as `chunks/2.2/`, with redirects from the old `chunk.html?id=` links.
3. **Done: interactive parts as modules.** `app.js` was split into small modules (`src/scripts/`), with one module for saved progress shared by every page. The `agency-learning-v2` key and the migration from older versions are kept. The course map and the home page are built ahead of time too. They use plain modules rather than a UI framework, because the pages only fill in progress on built markup.
4. **Done: remove `app.js` and the `data/` JSON endpoints.** The course index is embedded in each page instead, so a chunk page needs no requests beyond its script and styles.

## Live site

The site is live at https://adamsuk.github.io/agency/. Every push to `main` that passes the checks and tests is deployed there by the workflow. Pages is set to deploy from GitHub Actions (Settings, then Pages, then Source). To deploy again without a new commit, run the "Build and deploy learning site" workflow on `main` from the Actions tab.
