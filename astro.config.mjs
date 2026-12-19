import { defineConfig } from "astro/config";

// GitHub Pages serves a project site under /<repo>/, so CI sets BASE_PATH to that.
// Locally it is "/", so `npm run dev` and `npm run preview` work at the root.
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  base,
  // "file" keeps the old URLs: index.html, chunk.html?id=2.2, guide.html and so on.
  build: { format: "file" },
  trailingSlash: "ignore",
  // Browsers the CSS is built for. The minifier adds vendor prefixes these need, such as
  // -webkit-backdrop-filter for Safari, and keeps the standard property for the rest.
  // Without targets it keeps only one of a prefixed and unprefixed pair.
  vite: { build: { cssTarget: ["chrome111", "firefox113", "safari15.4", "edge111"] } },
  devToolbar: { enabled: false }
});
