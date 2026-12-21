/* Renders Astro components to HTML with the Container API, and small helpers for reading it. */
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";

let container: AstroContainer | undefined;

export async function render(component: Parameters<AstroContainer["renderToString"]>[0], props: Record<string, unknown> = {}) {
  container ??= await AstroContainer.create();
  return container.renderToString(component, { props });
}

/** The rendered HTML as a document, for querying. */
export function dom(html: string) {
  return new JSDOM(html).window.document;
}

/** Text that only shows up when a value was missing or the wrong type while rendering. */
export const LEAKS = /\bundefined\b|\bNaN\b|\[object Object\]|>null</;
