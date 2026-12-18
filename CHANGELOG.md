# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- 2026-12-18: Static learning site in `site/` with the full AI agents and agentic systems course: 10 modules, 38 chunks, reviewer prompts, stage gates, the REVIEWER.md instructions, the how-this-teaches section and all source links. Content lives in JSON files under `site/data/`.
- 2026-12-18: Contents sidebar with module and chunk navigation, a URL hash per chunk, progress checkboxes saved in localStorage, copy buttons on code blocks and prompts, and a mobile layout.
- 2026-12-18: GitHub Actions workflow `.github/workflows/pages.yml` that deploys `site/` to GitHub Pages on push to `main`.

### Changed

- 2026-12-18: README rewritten to describe the site, its file structure, how to edit the content and how deployment works.
- 2026-12-18: Workflow now validates the site on every pull request and push (JSON parses, all 38 chunk files load, no em or en dashes) and uploads a downloadable `site-preview` artifact. Deployment to GitHub Pages runs only on push to `main` or by hand, and only when the repo is public, so runs stay green while it is private.
- 2026-12-18: README now explains how to preview the site locally or from the `site-preview` artifact, and has a "Going live" checklist for making the repo public and enabling Pages.
- 2026-12-18: index.html is now an overview and contents page listing modules and chunks. Each chunk has its own page at `chunk.html?id=<id>` with previous/next links, a Back to contents link and the chunk in the page title. Old `index.html#chunk-<id>` links redirect there. Progress checkboxes still work and the contents list shows ticks.
