/// <reference types="vitest/config" />
// Unit, component and content tests. Astro's Vite setup is reused so components render
// through the Container API with the same plugins and base path as the real build.
import { getViteConfig } from "astro/config";

// Dates are checked in a zone with summer time, so a day key that slips an hour shows up.
process.env.TZ = "Europe/London";

export default getViteConfig({
  test: {
    include: ["test/{unit,components,content}/**/*.test.{js,ts}"],
    environment: "node",
    globalSetup: ["test/helpers/sync-content.ts"],
    // Undo vi.stubGlobal (the jsdom window in test/helpers/client.ts) after every test.
    unstubGlobals: true
  }
});
