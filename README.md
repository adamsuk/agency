# agency

Structured learning path for AI agents and agentic systems. Curated curriculum pulling the best from Stanford CS329Z, Hugging Face, LangChain, Anthropic, Microsoft and more, with clear source signposting.

## The learning site

The course is published as a static site on GitHub Pages from the `site/` folder. It has no build step and no dependencies: plain HTML, CSS and vanilla JavaScript that loads the course content from JSON files.

What the site includes:

- All 10 modules and 38 chunks, each with its objective, prerequisites, time estimate, learning approach, explanation, examples, code, GitHub files, definition of done, self-check questions and go deeper links.
- A reviewer prompt for every chunk and 11 stage-gate prompts, plus the full `REVIEWER.md` instructions.
- The "How this Page teaches" section, the 12 week schedule, the resources from the original post and the sources on learning.
- An overview page with a contents list grouped by module. Each chunk opens on its own page, for example `chunk.html?id=2.2`, with previous/next links and a Back to contents link. An older `index.html#chunk-2.2` link still opens that page.
- A contents sidebar. On the overview, a module name jumps to that module in the contents list and a chunk name opens its page. On a chunk page, the sidebar links to every chunk and highlights the one you are reading.
- Progress checkboxes in the progress tracker and on each chunk page, saved in the browser with localStorage. The contents list shows a tick when a chunk is marked done.
- Copy buttons on every code block, prompt and command.
- A layout that works on phones, with the contents in a slide-out menu.

## File structure

```
site/
  index.html          overview, contents, schedule and progress
  chunk.html          one chunk, chosen with ?id=
  styles.css          styling, light and dark mode, mobile layout
  app.js              loads the data and renders the site
  favicon.svg
  data/
    course.json       modules, chunk order, reviewer instructions, stage gates, schedule, resource lists
    chunks/
      0.1.json        one file per chunk, named by chunk id
      1.1.json
      ...
.github/workflows/pages.yml   validates the site, uploads a preview, and deploys to Pages when public
CHANGELOG.md
```

## Editing the content

- To change a chunk, edit its file in `site/data/chunks/`, for example `site/data/chunks/2.2.json`. Each file holds the chunk's text, code, repo steps, definition of done, self-check questions, reviewer prompt and links.
- To add a chunk, create `site/data/chunks/<id>.json` in the same shape, then add its id to `chunkOrder` in `site/data/course.json`, in the position where it should appear. Set its `mod` to the module it belongs to.
- To change modules, the schedule, stage-gate prompts, `REVIEWER.md` text or resource lists, edit `site/data/course.json`. A stage gate appears after the chunk whose id matches its `after` field.
- The intro sections (How this works, Using your own agentic reviewer, How this Page teaches, Your GitHub learning repo) and the contents list are written in `site/app.js`.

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

## Checks and deployment

`.github/workflows/pages.yml` has two jobs:

- **Validate site** runs on every pull request and push. It checks that the JSON parses, that all 38 chunk files load, and that there are no em or en dashes. It then uploads `site/` as the `site-preview` artifact.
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
