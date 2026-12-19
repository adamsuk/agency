import { defineConfig } from "astro/config";

// GitHub Pages serves a project site under /<repo>/, so CI sets BASE_PATH to that.
// Locally it is "/", so `npm run dev` and `npm run preview` work at the root.
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  base,
  // "file" keeps the old URLs: index.html, chunk.html?id=2.2, guide.html and so on.
  build: { format: "file" },
  trailingSlash: "ignore",
  devToolbar: { enabled: false }
});
