# agency

Structured learning path for AI agents and agentic systems. Curated curriculum pulling the best from Stanford CS329Z, Hugging Face, LangChain, Anthropic, Microsoft and more, with clear source signposting.

## The learning site

The course is published as a static site on GitHub Pages from the `site/` folder. It has no build step and no dependencies: plain HTML, CSS and vanilla JavaScript that loads the course content from JSON files.

What the site includes:

- **Home dashboard.** New learners get a hero with the course method (learn, recall, build, review) and a start button. Returning learners get a resume card that opens the next unfinished step, a progress ring, a day streak, the number of review cards due, the next milestone and, once a start date is set, this week's chunks with an on track or behind flag.
- **Learning path.** All 10 modules as a timeline, each with its goal, a segmented progress bar, time left, and every chunk with its status, learning approach tag and time. Stage gates and milestone gates sit after the chunk they follow.
- **Guided chunk pages** at `chunk.html?id=2.2`. A header with the objective, prerequisites (linked, with a warning if they are not done yet) and the learning approach explained. Then five steps, with a sticky step bar and a side rail that tick off as you go:
  1. Learn: the explanation, key ideas, highlighted code and the example.
  2. Recall: answer each self-check question from memory in a text box before the model answer is shown, then grade yourself. Answers can be copied as Markdown for `retrieval/<id>.md`.
  3. Build: the repo files as a checklist, plus the commit commands.
  4. Check: the definition of done as a checklist.
  5. Review: the reviewer prompt, a "my reviewer gave a pass" tick, any stage gate prompt and the go deeper links.
  A finish panel marks the chunk done (with a small celebration), adds its questions to the review queue and links to the next chunk. Previous and next links, and the left and right arrow keys, move between chunks. Focus mode hides the course map.
- **Spaced review** (`review.html`). Every finished chunk's questions come back at about 1, 7 and 21 days (then 60 and 120), mixed across chunks so you practise choosing the right idea. Grade each card as missed, partly or nailed it; the buttons show when it will come back. A two week forecast shows what is coming, and a practice mode works even when nothing is due.
- **Progress** (`progress.html`). Stats, an activity heatmap, milestones, progress by module, the 12 week schedule tied to your start date, and export, import and reset.
- **Guide** (`guide.html`). How this works, using your own agentic reviewer with the full `REVIEWER.md`, how the course teaches (each approach with the chunks that use it), the learning repo layout, the schedule and every resource.
- **Everywhere.** A course map sidebar with per-chunk status, a search palette (press `/` or Ctrl K) over chunks, pages and actions, keyboard shortcuts (press `?`), light, dark and system themes, copy buttons on all code and prompts, and a phone layout with a slide-out course map and a bottom tab bar.
- Old links still work: `index.html#chunk-2.2` opens the chunk page and old section links such as `index.html#schedule` open the guide.

Progress, answers, review cards and preferences are saved in the browser with localStorage under `agency-learning-v2`. Progress saved by the earlier version of the site is migrated automatically.

## File structure

```
site/
  index.html          home dashboard and learning path
  chunk.html          one guided chunk, chosen with ?id=
  review.html         spaced review
  progress.html       stats, activity, milestones, plan and data export
  guide.html          how the course works and every resource
  styles.css          design system, light and dark themes, mobile layout
  app.js              loads the data and renders every page
  favicon.svg
  data/
    course.json       modules, chunk order, reviewer instructions, stage gates, schedule, resource lists
    chunks/
      0.1.json        one file per chunk, named by chunk id
      1.1.json
      ...
test/e2e.js         browser tests, run with node test/e2e.js
.github/workflows/pages.yml   validates and tests the site, uploads a preview, and deploys to Pages when public
CHANGELOG.md
```

## Editing the content

- To change a chunk, edit its file in `site/data/chunks/`, for example `site/data/chunks/2.2.json`. Each file holds the chunk's text, code, repo steps, definition of done, self-check questions, reviewer prompt and links.
- To add a chunk, create `site/data/chunks/<id>.json` in the same shape, then add its id to `chunkOrder` in `site/data/course.json`, in the position where it should appear. Set its `mod` to the module it belongs to.
- To change modules, the schedule, stage-gate prompts, `REVIEWER.md` text or resource lists, edit `site/data/course.json`. A stage gate appears after the chunk whose id matches its `after` field.
- The guide sections (How this works, Using your own agentic reviewer, How this course teaches, Your GitHub learning repo), the milestones and the learning approach descriptions are written in `site/app.js`. Each chunk's `approach` text is matched to one of the approaches by keyword to choose its coloured tag.

## Preview locally

Check out the pull request and serve the site:

```sh
gh pr checkout 1
python3 -m http.server -d site 8000
```

Then open http://localhost:8000/ in a browser. Opening `site/index.html` directly from disk won't work, because browsers block loading the JSON files that way.

You can also download the built site from the pull request's checks:

1. Open the pull request and go to its Checks tab, or open the workflow run from the checks list at the bottom of the Conversation tab.
2. Open the "Build and deploy learning site" run.
3. In the Artifacts section at the bottom of the run summary, download `site-preview`.
4. Unzip it, then run `python3 -m http.server -d <unzipped folder> 8000` and open http://localhost:8000/.

## Tests

`test/e2e.js` drives the real site in Chromium: the home page and path, chunk steps and completion, recall nudges and grading, the review queue, progress, the guide, search, themes, old links, migration from the old progress format and the phone layout. It serves `site/` itself. To run it locally:

```sh
npm install --no-save playwright
npx playwright install chromium
node test/e2e.js
```

## Checks and deployment

`.github/workflows/pages.yml` has two jobs:

- **Validate site** runs on every pull request and push. It checks that the JSON parses, that all 38 chunk files load, and that there are no em or en dashes. It then runs the browser tests in `test/e2e.js` with Playwright and Chromium, and uploads `site/` as the `site-preview` artifact.
- **Deploy to GitHub Pages** runs only on a push to `main`, or when started by hand, and only when the repo is public. While the repo is private it is skipped, so runs stay green.

## Going live

The repo is private for now. To publish the site:

1. Make the repo public: Settings, then General, then Danger Zone, then Change visibility.
2. Enable Pages with GitHub Actions as the source. Either go to Settings, then Pages, and set Source to "GitHub Actions", or run:

   ```sh
   gh api -X POST repos/adamsuk/agency/pages -f build_type=workflow
   ```

3. Merge the pull request, or re-run the "Build and deploy learning site" workflow on `main` from the Actions tab.
4. The site appears at https://adamsuk.github.io/agency/.
