/* Vitest runs Astro in dev mode, which reads the content collections from .astro/data-store.json.
   Nothing refreshes that file outside `astro dev`, so a test could read stale content, or none in
   a fresh checkout. This syncs the collections from src/content (the same schema checks as the
   build) and puts the result where dev mode reads it, before any test runs. */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

export default function () {
  // The CLI, not the API: Vitest loads this file through Vite, which resolves "astro" to its browser entry.
  execFileSync(process.execPath, ["node_modules/astro/bin/astro.mjs", "sync"], { stdio: ["ignore", "ignore", "inherit"] });
  // Where `astro sync` keeps the collections: Astro's cacheDir, node_modules/.astro unless astro.config.mjs changes it.
  const synced = "node_modules/.astro/data-store.json";
  if (!existsSync(synced)) throw new Error(`astro sync did not write ${synced}. If cacheDir was changed in astro.config.mjs, change this path to match.`);
  mkdirSync(".astro", { recursive: true });
  copyFileSync(synced, ".astro/data-store.json");
}
