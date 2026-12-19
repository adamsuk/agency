/* URLs inside the site. Every link starts at the site root, such as /agency/ on GitHub
   Pages, because chunk pages sit one folder down at chunks/<id>/. */
export const ROOT = import.meta.env.BASE_URL.replace(/\/?$/, "/");

export function url(path = "") {
  return ROOT + path.replace(/^\//, "");
}

export function chunkUrl(id: string, step?: string) {
  return url(`chunks/${encodeURIComponent(id)}/`) + (step ? `#${step}` : "");
}
