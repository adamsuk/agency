import { defineConfig } from "astro/config";

// GitHub Pages serves a project site under /<repo>/, so CI sets BASE_PATH to that.
// Locally it is "/", so `npm run dev` and `npm run preview` work at the root.
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  base,
  // "preserve" keeps index.html, guide.html and the other pages as files, and builds
  // chunks/[id]/index.astro as chunks/2.2/index.html, served at chunks/2.2/.
  build: { format: "preserve" },
  trailingSlash: "ignore",
  // Browsers the CSS is built for. The minifier adds vendor prefixes these need, such as
  // -webkit-backdrop-filter for Safari, and keeps the standard property for the rest.
  // Without targets it keeps only one of a prefixed and unprefixed pair.
  vite: { build: { cssTarget: ["chrome111", "firefox113", "safari15.4", "edge111"] } },
  devToolbar: { enabled: false }
});
