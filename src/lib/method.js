/* Shared by src/scripts (in the browser) and the Astro components (at build time),
   so markup drawn in either place matches: the learning steps, approaches, milestones and icons. */

export const MILESTONES = [
  { id: "milestone-1", n: 1, chunk: "4.5", title: "Agent harness", text: "Assignment 1 done, memo written, 10 minute explanation recorded" },
  { id: "milestone-2", n: 2, chunk: "7.6", title: "Your own eval task", text: "Own eval task running, analysis and explanation" },
  { id: "milestone-3", n: 3, chunk: "9.3", title: "Capstone", text: "Capstone measured with your eval" }
];
export const APPROACHES = {
  worked: { label: "Worked, then faded, examples", short: "Worked example", icon: "layers", hue: 215,
    used: "New technical patterns, such as the agent loop, BM25 and framework approval",
    why: "Studying a full solution first lowers load for complex tasks; removing help gradually hands the work to you (Paas and van Merri\u00ebnboer, 2020)." },
  retrieval: { label: "Retrieval practice", short: "Retrieval", icon: "bulb", hue: 268,
    used: "Concepts such as memory types, eval metrics and LLM basics",
    why: "Recalling from memory beats rereading (Dunlosky et al., 2013; 2021 classroom review)." },
  spaced: { label: "Spaced review", short: "Spaced review", icon: "repeat", hue: 292,
    used: "Review chunks at about 1, 7 and 21 days",
    why: "Spaced retrieval beats doing it all at once (2020 meta-analysis)." },
  interleave: { label: "Interleaving", short: "Interleaving", icon: "shuffle", hue: 178,
    used: "Mixed scenarios across retrieval, tools and agent patterns",
    why: "Mixing related problems makes you choose the right approach, not just repeat the last one (Dunlosky et al., 2013, rated interleaving moderate utility)." },
  elaborate: { label: "Elaboration and self-explanation", short: "Elaboration", icon: "message", hue: 36,
    used: "Architecture and design trade-offs, such as multi-agent, frameworks and safety",
    why: "Explaining why a choice beats its alternatives builds judgement." },
  project: { label: "Project-based and deliberate practice", short: "Project", icon: "wrench", hue: 148,
    used: "Building the loop, MCP server, Stanford assignments and capstone",
    why: "Real builds with feedback from tests and transcripts, focused on weak spots." },
  feynman: { label: "Feynman write-up, learning in public", short: "Feynman", icon: "pencil", hue: 12,
    used: "Milestone explanations and the final consolidation",
    why: "Teaching it in plain words exposes gaps." },
  account: { label: "Accountability", short: "Accountability", icon: "flag", hue: 340,
    used: "Your GitHub learning log and commit history",
    why: "Self-paced courses have low completion, median around 13% across MOOCs (Jordan, 2015), so a visible record and deadlines help." }
};
export const APPROACH_KEYS = [
  ["worked", /worked|faded/], ["spaced", /spaced/], ["retrieval", /retrieval/], ["interleave", /interleav/],
  ["elaborate", /elaboration|self-explanation/], ["project", /project|deliberate/], ["feynman", /feynman/], ["account", /accountab/]
];
export const STEPS = [
  { id: "learn", label: "Learn", icon: "book", blurb: "Read the explanation and work through the examples." },
  { id: "recall", label: "Recall", icon: "bulb", blurb: "Answer from memory first, then check. Effortful recall is what makes it stick." },
  { id: "build", label: "Build", icon: "git", blurb: "Add these files to your agents-learning repo and commit.", landing: "Commit the chunk's files to your agents-learning repo." },
  { id: "check", label: "Check", icon: "target", blurb: "Tick each item only when it is really true." },
  { id: "review", label: "Review", icon: "shield", blurb: "Have your own reviewer agent question your work." }
];
/* ---------- icons ---------- */
export const ICONS = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3v1h6v-1c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  git: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 9v6"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
  sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
  focus: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  circle: '<circle cx="12" cy="12" r="9"/>'
};
export function icon(name, cls) {
  return '<svg class="ico' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
}
export const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)"/><path d="M10.5 20.5a7 7 0 1 1 11 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="m19 21.5 3 -1 .6 3.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="15.5" r="2.6" fill="#fff"/></svg>';
export function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
export function approachKey(text) {
  let t = String(text || "").toLowerCase(), best = null, at = Infinity;
  APPROACH_KEYS.forEach(function (k) { var i = t.search(k[1]); if (i !== -1 && i < at) { at = i; best = k[0]; } });
  return best || "elaborate";
}

/* ---------- the learner's repo ---------- */
/** The repo the course asks every learner to keep (see the guide). */
export const LEARNING_REPO = "agents-learning";
/** The file or folder a Build item asks for in agents-learning, such as "notes/2.1-loop.md" or
    "exercises/2.2-faded/", or REVIEWER.md at the root, or null when it is not one file of this
    chunk's own: README.md and reviews/revisit.md are shared by many chunks, and milestone work
    lives in other repos. */
export function repoPath(text) {
  const m = String(text).match(/^(?:In agents-learning:\s+)?((?:notes|retrieval|exercises|reviews|reflections)\/[^\s:]+|REVIEWER\.md(?=:))/);
  if (!m) return null;
  const p = m[1].replace(/[.,;]$/, "");
  return p === "reviews/revisit.md" ? null : p;
}
