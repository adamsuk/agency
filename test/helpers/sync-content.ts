/* Vitest runs Astro in dev mode, which reads the content collections from .astro/data-store.json.
   Nothing refreshes that file outside `astro dev`, so a test could read stale content, or none in
   a fresh checkout. This syncs the collections from src/content (the same schema checks as the
   build) and puts the result where dev mode reads it, before any test runs. */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

export default function () {
  // The CLI, not the API: Vitest loads this file through Vite, which resolves "astro" to its browser entry.
  execFileSync(process.execPath, ["node_modules/astro/bin/astro.mjs", "sync"], { stdio: ["ignore", "ignore", "inherit"] });
  mkdirSync(".astro", { recursive: true });
  copyFileSync("node_modules/.astro/data-store.json", ".astro/data-store.json");
}
