# agency

Structured learning path for AI agents and agentic systems. Curated curriculum pulling the best from Stanford CS329Z, Hugging Face, LangChain, Anthropic, Microsoft and more, with clear source signposting.

## The learning site

The course is published as a static site on GitHub Pages from the `site/` folder. It has no build step and no dependencies: plain HTML, CSS and vanilla JavaScript that loads the course content from JSON files.

What the site includes:

- All 10 modules and 38 chunks, each with its objective, prerequisites, time estimate, learning approach, explanation, examples, code, GitHub files, definition of done, self-check questions and go deeper links.
- A reviewer prompt for every chunk and 11 stage-gate prompts, plus the full `REVIEWER.md` instructions.
- The "How this Page teaches" section, the 12 week schedule, the resources from the original post and the sources on learning.
- A contents sidebar with module and chunk navigation. Each chunk has its own URL hash, for example `#chunk-2.2`.
- Progress checkboxes on each chunk and in the progress tracker, saved in the browser with localStorage.
- Copy buttons on every code block, prompt and command.
- A layout that works on phones, with the contents in a slide-out menu.

## File structure

```
site/
  index.html          page shell
  styles.css          styling, light and dark mode, mobile layout
  app.js              loads the data and renders the site
  favicon.svg
  data/
    course.json       modules, chunk order, reviewer instructions, stage gates, schedule, resource lists
    chunks/
      0.1.json        one file per chunk, named by chunk id
      1.1.json
      ...
.github/workflows/pages.yml   deploys site/ to GitHub Pages on push to main
CHANGELOG.md
```

## Editing the content

- To change a chunk, edit its file in `site/data/chunks/`, for example `site/data/chunks/2.2.json`. Each file holds the chunk's text, code, repo steps, definition of done, self-check questions, reviewer prompt and links.
- To add a chunk, create `site/data/chunks/<id>.json` in the same shape, then add its id to `chunkOrder` in `site/data/course.json`, in the position where it should appear. Set its `mod` to the module it belongs to.
- To change modules, the schedule, stage-gate prompts, `REVIEWER.md` text or resource lists, edit `site/data/course.json`. A stage gate appears after the chunk whose id matches its `after` field.
- The intro sections (How this works, Using your own agentic reviewer, How this Page teaches, Your GitHub learning repo) are written in `site/app.js`.

To preview locally, serve the folder and open it in a browser:

```sh
cd site
python3 -m http.server 8000
# then open http://localhost:8000/
```

Opening `index.html` directly from disk won't work, because browsers block loading the JSON files that way.

## Deployment

`.github/workflows/pages.yml` deploys `site/` whenever `main` changes, or when run by hand from the Actions tab. In the repo settings, Pages must use "GitHub Actions" as its source.
