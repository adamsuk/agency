/* Behaviour checks for the overview contents list, chunk sidebar and chunk pager.
   Run: node test/contents.js
   Uses a small DOM stand-in so the site's own app.js can be loaded with no dependencies. */
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var root = path.join(__dirname, "..");
var siteDir = path.join(root, "site");
var source = fs.readFileSync(path.join(siteDir, "app.js"), "utf8");
var course = JSON.parse(fs.readFileSync(path.join(siteDir, "data", "course.json"), "utf8"));
var STORE_KEY = "agency-learning-progress-v1";
var TICK = "\u2713";
var failures = 0;

function assert(cond, msg) {
  if (cond) return;
  failures++;
  console.error("FAIL: " + msg);
  throw new Error(msg);
}

var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };

function decode(s) {
  return String(s)
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function ClassList(el) {
  this.el = el;
}
ClassList.prototype._list = function () {
  return (this.el.attrs.class || "").split(/\s+/).filter(Boolean);
};
ClassList.prototype._save = function (list) {
  if (list.length) this.el.attrs.class = list.join(" ");
  else delete this.el.attrs.class;
};
ClassList.prototype.contains = function (name) {
  return this._list().indexOf(name) !== -1;
};
ClassList.prototype.add = function (name) {
  var list = this._list();
  if (list.indexOf(name) === -1) list.push(name);
  this._save(list);
};
ClassList.prototype.remove = function (name) {
  this._save(this._list().filter(function (c) { return c !== name; }));
};
ClassList.prototype.toggle = function (name, force) {
  var has = this.contains(name);
  var next = force === undefined ? !has : !!force;
  if (next) this.add(name);
  else this.remove(name);
  return next;
};

function createEl(tag) {
  var el = {
    nodeType: 1,
    tagName: String(tag || "").toUpperCase(),
    attrs: {},
    children: [],
    parentNode: null,
    hidden: false,
    checked: false,
    style: {},
    _listeners: {},
    _text: ""
  };
  el.classList = new ClassList(el);
  el.getAttribute = function (name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  };
  el.setAttribute = function (name, value) { this.attrs[name] = String(value); };
  el.addEventListener = function (type, fn) {
    (this._listeners[type] || (this._listeners[type] = [])).push(fn);
  };
  el.matches = function (sel) { return matchesSelector(this, sel); };
  el.closest = function (sel) {
    var n = this;
    while (n && n.matches) {
      if (n.matches(sel)) return n;
      n = n.parentNode;
    }
    return null;
  };
  el.querySelectorAll = function (sel) {
    var out = [];
    this.children.forEach(function (child) { walk(child, sel, out); });
    return out;
  };
  el.querySelector = function (sel) { return this.querySelectorAll(sel)[0] || null; };
  el.appendChild = function (child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  };
  el.removeChild = function (child) {
    var i = this.children.indexOf(child);
    if (i >= 0) this.children.splice(i, 1);
    child.parentNode = null;
    return child;
  };
  el.scrollIntoView = function () {};
  el.select = function () {};
  Object.defineProperty(el, "id", {
    get: function () { return this.getAttribute("id") || ""; }
  });
  Object.defineProperty(el, "textContent", {
    get: function () {
      if (!this.children.length) return this._text || "";
      return this.children.map(function (c) { return c.textContent || ""; }).join("");
    },
    set: function (value) {
      this._text = String(value);
      this.children = [];
    }
  });
  Object.defineProperty(el, "innerHTML", {
    get: function () { return this.children.map(serialize).join(""); },
    set: function (html) {
      this.children = [];
      this._text = "";
      parseInto(String(html), this);
    }
  });
  return el;
}

function serialize(node) {
  if (!node || node.nodeType === 3) return node ? node.textContent : "";
  var attrs = Object.keys(node.attrs).map(function (k) {
    return " " + k + "=\"" + node.attrs[k] + "\"";
  }).join("");
  var name = node.tagName.toLowerCase();
  if (VOID[name]) return "<" + name + attrs + ">";
  var inner = node.children.length ? node.children.map(serialize).join("") : (node._text || "");
  return "<" + name + attrs + ">" + inner + "</" + name + ">";
}

function parseAttrs(raw) {
  var attrs = {};
  var re = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g;
  var m;
  while ((m = re.exec(raw))) {
    var val = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ""));
    attrs[m[1]] = decode(val);
  }
  return attrs;
}

function parseInto(html, parent) {
  var stack = [parent];
  var re = /<!--[\s\S]*?-->|<\/([A-Za-z0-9]+)\s*>|<([A-Za-z0-9]+)([^>]*)\/?>|([^<]+)/g;
  var m;
  while ((m = re.exec(html))) {
    if (m[0].indexOf("<!--") === 0) continue;
    if (m[1]) {
      var closing = m[1].toUpperCase();
      for (var i = stack.length - 1; i > 0; i--) {
        var popped = stack.pop();
        if (popped.tagName === closing) break;
      }
      continue;
    }
    if (m[2]) {
      var el = createEl(m[2]);
      var raw = (m[3] || "").replace(/\/\s*$/, "");
      el.attrs = parseAttrs(raw);
      el.classList = new ClassList(el);
      if (Object.prototype.hasOwnProperty.call(el.attrs, "checked")) el.checked = true;
      if (Object.prototype.hasOwnProperty.call(el.attrs, "hidden")) el.hidden = true;
      el.parentNode = stack[stack.length - 1];
      stack[stack.length - 1].children.push(el);
      if (!VOID[m[2].toLowerCase()]) stack.push(el);
      continue;
    }
    if (m[4]) {
      var text = decode(m[4]);
      if (!text) continue;
      stack[stack.length - 1].children.push({
        nodeType: 3,
        textContent: text,
        children: [],
        parentNode: stack[stack.length - 1]
      });
    }
  }
}

function matchSimple(el, sel) {
  if (!el || el.nodeType === 3) return false;
  var tag = null;
  var id = null;
  var classes = [];
  var attrs = [];
  var re = /\[([^\]]+)\]|([.#])([A-Za-z0-9_-]+)|([A-Za-z0-9_-]+)/g;
  var m;
  var saw = false;
  while ((m = re.exec(sel))) {
    saw = true;
    if (m[1]) {
      var eq = m[1].indexOf("=");
      if (eq === -1) attrs.push([m[1].trim(), null]);
      else {
        var name = m[1].slice(0, eq).trim();
        var val = m[1].slice(eq + 1).trim();
        if ((val.charAt(0) === "\"" && val.charAt(val.length - 1) === "\"") ||
            (val.charAt(0) === "'" && val.charAt(val.length - 1) === "'")) {
          val = val.slice(1, -1);
        }
        attrs.push([name, val]);
      }
    } else if (m[2] === ".") classes.push(m[3]);
    else if (m[2] === "#") id = m[3];
    else tag = m[4].toUpperCase();
  }
  if (!saw) return false;
  if (tag && el.tagName !== tag) return false;
  if (id && el.getAttribute("id") !== id) return false;
  for (var c = 0; c < classes.length; c++) {
    if (!el.classList.contains(classes[c])) return false;
  }
  for (var a = 0; a < attrs.length; a++) {
    var got = el.getAttribute(attrs[a][0]);
    if (got === null) return false;
    if (attrs[a][1] !== null && got !== attrs[a][1]) return false;
  }
  return true;
}

function matchesSelector(el, selector) {
  var parts = selector.trim().split(/\s+/);
  if (!matchSimple(el, parts[parts.length - 1])) return false;
  var node = el;
  for (var i = parts.length - 2; i >= 0; i--) {
    node = node.parentNode;
    while (node && !matchSimple(node, parts[i])) node = node.parentNode;
    if (!node) return false;
  }
  return true;
}

function walk(node, sel, out) {
  if (!node || node.nodeType === 3) return;
  if (node.matches && node.matches(sel)) out.push(node);
  (node.children || []).forEach(function (child) { walk(child, sel, out); });
}

function findId(node, id) {
  if (!node || node.nodeType === 3) return null;
  if (node.getAttribute && node.getAttribute("id") === id) return node;
  var kids = node.children || [];
  for (var i = 0; i < kids.length; i++) {
    var found = findId(kids[i], id);
    if (found) return found;
  }
  return null;
}

function createDocument() {
  var doc = {
    title: "",
    body: null,
    _listeners: {},
    addEventListener: function (type, fn) {
      (this._listeners[type] || (this._listeners[type] = [])).push(fn);
    },
    getElementById: function (id) { return findId(this.body, id); },
    querySelectorAll: function (sel) {
      var out = [];
      walk(this.body, sel, out);
      return out;
    },
    querySelector: function (sel) { return this.querySelectorAll(sel)[0] || null; },
    createElement: function (tag) { return createEl(tag); },
    execCommand: function () { return false; }
  };
  var body = createEl("body");
  body.innerHTML = [
    '<header class="topbar">',
    '<button id="menuBtn" class="iconbtn" aria-label="Open contents" aria-expanded="false" aria-controls="sidebar">Contents</button>',
    '<a class="brand" href="#overview">Learning AI agents and agentic systems</a>',
    '<span id="progressPill" class="pill" aria-live="polite"></span>',
    "</header>",
    '<div class="layout">',
    '<nav id="sidebar" class="sidebar" aria-label="Course contents"></nav>',
    '<main id="main" tabindex="-1"><p class="loading">Loading course...</p></main>',
    "</div>",
    '<div id="backdrop" class="backdrop" hidden></div>'
  ].join("");
  doc.body = body;
  return doc;
}

function fetchJson(url) {
  try {
    var text = fs.readFileSync(path.join(siteDir, url), "utf8");
    return Promise.resolve({
      ok: true,
      status: 200,
      json: function () { return Promise.resolve(JSON.parse(text)); }
    });
  } catch (err) {
    return Promise.resolve({
      ok: false,
      status: 404,
      json: function () { return Promise.reject(err); }
    });
  }
}

function fire(doc, type, target) {
  (doc._listeners[type] || []).forEach(function (fn) { fn({ type: type, target: target }); });
}

function loadPage(opts) {
  opts = opts || {};
  var doc = createDocument();
  var storage = Object.assign({}, opts.storage || {});
  var location = {
    pathname: opts.pathname || "/index.html",
    search: opts.search || "",
    hash: opts.hash || "",
    replaced: null,
    replace: function (url) { this.replaced = url; }
  };
  var localStorage = {
    getItem: function (key) {
      return Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null;
    },
    setItem: function (key, value) { storage[key] = String(value); },
    removeItem: function (key) { delete storage[key]; }
  };
  var windowObj = {
    location: location,
    scrolled: null,
    addEventListener: function () {},
    scrollTo: function (x, y) { windowObj.scrolled = [x, y]; }
  };
  var sandbox = {
    document: doc,
    location: location,
    localStorage: localStorage,
    window: windowObj,
    fetch: fetchJson,
    navigator: {},
    console: console,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: "site/app.js" });
  var deadline = Date.now() + 4000;
  return new Promise(function (resolve, reject) {
    function poll() {
      var main = doc.getElementById("main");
      if (location.replaced) {
        resolve({ doc: doc, location: location, storage: storage, window: windowObj });
        return;
      }
      if (main && main.textContent.indexOf("Could not load") !== -1) {
        reject(new Error(main.textContent));
        return;
      }
      if (doc.body.getAttribute("data-ready") === "true") {
        resolve({ doc: doc, location: location, storage: storage, window: windowObj });
        return;
      }
      if (Date.now() > deadline) {
        reject(new Error("timed out loading " + location.pathname + location.search + location.hash));
        return;
      }
      setTimeout(poll, 10);
    }
    poll();
  });
}

function tickText(root, id) {
  var nodes = root.querySelectorAll('[data-tick="chunk-' + id + '"]');
  assert(nodes.length === 1, "expected one tick for " + id + " in this root, found " + nodes.length);
  return nodes[0].textContent;
}

function box(doc, id) {
  var found = doc.querySelectorAll("input[data-progress]").filter(function (el) {
    return el.getAttribute("data-progress") === id;
  });
  assert(found.length === 1, "missing checkbox " + id);
  return found[0];
}

function saved(storage) {
  return JSON.parse(storage[STORE_KEY] || "{}");
}

function activeLinks(sidebar) {
  return sidebar.querySelectorAll("a").filter(function (a) {
    return a.classList.contains("active");
  });
}

async function main() {
  var probe = createEl("div");
  probe.innerHTML = '<a class="mod" href="#module-m0"><span data-tick="chunk-0.1"></span>0.1 Title</a>';
  assert(probe.querySelector("a.mod").getAttribute("href") === "#module-m0", "parser keeps href");
  var sample = probe.querySelector('[data-tick="chunk-0.1"]');
  sample.textContent = TICK;
  assert(sample.textContent === TICK, "tick text round trip");

  var index = await loadPage();
  var doc = index.doc;
  var mainEl = doc.getElementById("main");
  var sidebar = doc.getElementById("sidebar");
  var pill = doc.getElementById("progressPill");
  assert(course.chunkOrder.length === 38, "course has 38 chunks");
  assert(doc.title === course.title, "index title, got " + doc.title);
  assert(pill.textContent === "0 of 38 chunks done", "empty pill, got " + pill.textContent);
  assert(doc.getElementById("progressText").textContent === "0 of 38 chunks done", "progress text");

  ["overview", "how-this-works", "reviewer", "how-this-teaches", "learning-repo", "contents", "schedule", "progress", "post-resources", "learning-sources"].forEach(function (id) {
    assert(doc.getElementById(id), "missing section " + id);
  });
  assert(mainEl.textContent.indexOf("How this works") !== -1, "how this works");
  assert(mainEl.textContent.indexOf("Using your own agentic reviewer") !== -1, "reviewer section");
  assert(mainEl.textContent.indexOf("How this Page teaches") !== -1, "teaches section");
  assert(mainEl.textContent.indexOf("Your GitHub learning repo") !== -1, "learning repo");
  assert(mainEl.textContent.indexOf("Suggested 12 week schedule") !== -1, "schedule");
  assert(mainEl.textContent.indexOf("Progress tracker") !== -1, "tracker");
  assert(mainEl.textContent.indexOf("Every resource from the post") !== -1, "resources");
  assert(mainEl.textContent.indexOf("Sources on learning") !== -1, "sources");
  assert(doc.getElementById("resetProgress").textContent === "Reset progress", "reset button");
  assert(mainEl.textContent.indexOf(course.weeks[0][1]) !== -1, "schedule row");
  assert(mainEl.textContent.indexOf(course.postResources[0].title) !== -1, "resource title");

  assert(mainEl.innerHTML.indexOf("<article") === -1, "index renders a chunk article");
  assert(mainEl.innerHTML.indexOf('class="chunk"') === -1, "index renders chunk class");
  assert(mainEl.textContent.indexOf("Start from your 2.1 loop.") === -1, "index includes chunk body text");
  assert(mainEl.innerHTML.indexOf('href="#chunk-') === -1, "index has a #chunk- anchor");
  assert(sidebar.innerHTML.indexOf("#chunk-") === -1, "sidebar has a #chunk- anchor");

  var cursor = mainEl.innerHTML.indexOf('id="contents"');
  assert(cursor !== -1, "contents section");
  course.modules.forEach(function (mod) {
    var head = mainEl.innerHTML.indexOf('id="module-' + mod.id + '"', cursor);
    assert(head > cursor, "module heading " + mod.id);
    var chunkIds = course.chunkOrder.filter(function (id) {
      var file = JSON.parse(fs.readFileSync(path.join(siteDir, "data", "chunks", id + ".json"), "utf8"));
      return file.mod === mod.id;
    });
    var pos = head;
    assert(mainEl.innerHTML.indexOf(mod.label, head) !== -1, "module label " + mod.label);
    assert(mainEl.innerHTML.indexOf(mod.goal, head) !== -1, "module goal " + mod.id);
    chunkIds.forEach(function (id) {
      var file = JSON.parse(fs.readFileSync(path.join(siteDir, "data", "chunks", id + ".json"), "utf8"));
      var needle = 'href="chunk.html?id=' + encodeURIComponent(id) + '"';
      var at = mainEl.innerHTML.indexOf(needle, pos);
      assert(at > pos, "contents link " + id);
      var anchor = mainEl.innerHTML.slice(at, mainEl.innerHTML.indexOf("</a>", at));
      assert(anchor.indexOf(">" + id + "<") !== -1, "contents shows id " + id);
      assert(anchor.indexOf(file.title) !== -1, "contents shows title " + id);
      assert(anchor.indexOf(file.time) !== -1, "contents shows time " + id);
      pos = at + needle.length;
    });
    cursor = pos;
  });

  var sideChunks = sidebar.querySelectorAll("a").filter(function (a) {
    return (a.getAttribute("href") || "").indexOf("chunk.html?id=") === 0;
  });
  assert(sideChunks.length === 38, "sidebar chunk link count " + sideChunks.length);
  sideChunks.forEach(function (a, i) {
    assert(a.getAttribute("href") === "chunk.html?id=" + encodeURIComponent(course.chunkOrder[i]), "sidebar order " + course.chunkOrder[i]);
  });
  var sideMods = sidebar.querySelectorAll("a.mod");
  assert(sideMods.length === course.modules.length, "sidebar module count");
  sideMods.forEach(function (a, i) {
    assert(a.getAttribute("href") === "#module-" + course.modules[i].id, "module link " + course.modules[i].id);
  });

  var preset = {};
  preset[STORE_KEY] = JSON.stringify({ "chunk-1.1": true, "chunk-9.5": true });
  var marked = await loadPage({ storage: preset });
  assert(marked.doc.getElementById("progressPill").textContent === "2 of 38 chunks done", "preset pill");
  assert(tickText(marked.doc.getElementById("main"), "1.1") === TICK, "contents tick 1.1");
  assert(tickText(marked.doc.getElementById("sidebar"), "1.1") === TICK, "sidebar tick 1.1");
  assert(tickText(marked.doc.getElementById("main"), "9.5") === TICK, "contents tick 9.5");
  assert(tickText(marked.doc.getElementById("main"), "0.1") === "", "contents tick absent");
  assert(box(marked.doc, "chunk-1.1").checked === true, "tracker checkbox on");
  assert(box(marked.doc, "chunk-1.1").closest(".done-row").classList.contains("checked"), "tracker row checked");
  assert(box(marked.doc, "chunk-0.1").checked === false, "tracker checkbox off");

  var live = await loadPage();
  var liveDoc = live.doc;
  var target = box(liveDoc, "chunk-4.2");
  target.checked = true;
  fire(liveDoc, "change", target);
  assert(saved(live.storage)["chunk-4.2"] === true, "checkbox writes storage");
  assert(live.storage[STORE_KEY], "storage key present");
  assert(tickText(liveDoc.getElementById("main"), "4.2") === TICK, "tick updates from tracker");
  assert(tickText(liveDoc.getElementById("sidebar"), "4.2") === TICK, "sidebar tick updates");
  assert(liveDoc.getElementById("progressPill").textContent === "1 of 38 chunks done", "pill after one tick");
  assert(box(liveDoc, "chunk-4.2").closest(".done-row").classList.contains("checked"), "row class after tick");
  target.checked = false;
  fire(liveDoc, "change", target);
  assert(!Object.prototype.hasOwnProperty.call(saved(live.storage), "chunk-4.2"), "uncheck deletes key");
  assert(tickText(liveDoc.getElementById("main"), "4.2") === "", "tick clears");
  assert(liveDoc.getElementById("progressPill").textContent === "0 of 38 chunks done", "pill back to zero");

  var mile = box(liveDoc, "milestone-1");
  mile.checked = true;
  fire(liveDoc, "change", mile);
  assert(saved(live.storage)["milestone-1"] === true, "milestone saved");
  assert(liveDoc.getElementById("progressPill").textContent === "0 of 38 chunks done", "milestone does not count as a chunk");

  var resetPage = await loadPage({ storage: preset });
  fire(resetPage.doc, "click", resetPage.doc.getElementById("resetProgress"));
  assert(saved(resetPage.storage) && Object.keys(saved(resetPage.storage)).length === 0, "reset clears storage");
  assert(resetPage.doc.getElementById("progressPill").textContent === "0 of 38 chunks done", "pill after reset");
  assert(tickText(resetPage.doc.getElementById("main"), "1.1") === "", "contents tick cleared");
  assert(tickText(resetPage.doc.getElementById("sidebar"), "9.5") === "", "sidebar tick cleared");
  assert(box(resetPage.doc, "chunk-1.1").checked === false, "checkbox cleared");
  assert(!box(resetPage.doc, "chunk-1.1").closest(".done-row").classList.contains("checked"), "row class cleared");

  var jumped = await loadPage({ hash: "#module-m4" });
  var jumpedActive = activeLinks(jumped.doc.getElementById("sidebar"));
  assert(jumpedActive.length === 1 && jumpedActive[0].getAttribute("href") === "#module-m4", "module hash highlights the module link");
  assert(jumped.doc.getElementById("module-m4").textContent.indexOf("4. Harness project") !== -1, "module hash target is the contents heading");

  var old = await loadPage({ hash: "#chunk-3.2" });
  assert(old.location.replaced === "chunk.html?id=3.2", "old #chunk- link, got " + old.location.replaced);
  assert(old.doc.body.getAttribute("data-ready") !== "true", "old link rendered the index");
  var bare = await loadPage({ hash: "#2.2" });
  assert(bare.location.replaced === "chunk.html?id=2.2", "bare chunk hash, got " + bare.location.replaced);

  var chunk = await loadPage({ pathname: "/chunk.html", search: "?id=2.2" });
  var chunkMain = chunk.doc.getElementById("main");
  var chunkSide = chunk.doc.getElementById("sidebar");
  assert(chunk.doc.title === "2.2 Faded example: add tools and a transcript | " + course.title, "chunk title, got " + chunk.doc.title);
  assert(chunkMain.textContent.indexOf("Start from your 2.1 loop.") !== -1, "chunk body");
  assert((chunkMain.innerHTML.match(/<article/g) || []).length === 1, "one article on the chunk page");
  assert(chunkMain.innerHTML.indexOf('data-chunk="2.2"') !== -1, "current chunk id");
  assert(chunk.doc.querySelector("a.brand").getAttribute("href") === "index.html#overview", "brand returns home");
  var chunkActive = activeLinks(chunkSide);
  assert(chunkActive.length === 1, "one active sidebar link, found " + chunkActive.length);
  assert(chunkActive[0].getAttribute("href") === "chunk.html?id=2.2", "active link is the current chunk");
  var chunkHrefs = chunkSide.querySelectorAll("a").map(function (a) { return a.getAttribute("href") || ""; }).filter(function (href) {
    return href.indexOf("chunk.html?id=") === 0;
  });
  assert(chunkHrefs.length === 38, "chunk page sidebar links to every chunk");
  course.chunkOrder.forEach(function (id) {
    assert(chunkHrefs.indexOf("chunk.html?id=" + encodeURIComponent(id)) !== -1, "chunk page links to " + id);
  });
  chunkSide.querySelectorAll("a.mod").forEach(function (a, i) {
    assert(a.getAttribute("href") === "index.html#module-" + course.modules[i].id, "chunk page module link " + course.modules[i].id);
  });
  var overviewLink = chunkSide.querySelectorAll("a").filter(function (a) {
    return a.textContent.indexOf("Overview") !== -1;
  })[0];
  assert(overviewLink.getAttribute("href") === "index.html#overview", "chunk page overview link");
  assert(chunkSide.innerHTML.indexOf('href="#chunk-') === -1, "chunk sidebar uses page links");

  var doneOnChunk = box(chunk.doc, "chunk-2.2");
  doneOnChunk.checked = true;
  fire(chunk.doc, "change", doneOnChunk);
  assert(saved(chunk.storage)["chunk-2.2"] === true, "chunk page checkbox uses the same key");
  assert(chunk.doc.getElementById("progressPill").textContent === "1 of 38 chunks done", "chunk page pill");
  var back = await loadPage({ storage: chunk.storage });
  assert(tickText(back.doc.getElementById("main"), "2.2") === TICK, "index shows a tick saved from the chunk page");

  var missing = await loadPage({ pathname: "/chunk.html", search: "?id=missing" });
  assert(missing.doc.getElementById("main").textContent.indexOf("Chunk not found") !== -1, "unknown chunk");
  assert(activeLinks(missing.doc.getElementById("sidebar")).length === 0, "unknown chunk highlights nothing");
  var missingBack = missing.doc.getElementById("main").querySelector("a");
  assert(missingBack && missingBack.getAttribute("href") === "index.html", "unknown chunk links back, got " + (missingBack && missingBack.getAttribute("href")));

  function chunkFile(id) {
    return JSON.parse(fs.readFileSync(path.join(siteDir, "data", "chunks", id + ".json"), "utf8"));
  }
  function pagersOf(root) {
    return root.querySelectorAll("nav.pager");
  }
  function sideLink(nav, rel) {
    return nav.querySelector('a[rel="' + rel + '"]');
  }
  function assertPager(nav, prevId, nextId) {
    var prev = sideLink(nav, "prev");
    var next = sideLink(nav, "next");
    var back = nav.querySelector('a[href="index.html#contents"]');
    assert(back && back.textContent.indexOf("Back to contents") !== -1, "pager back link");
    if (prevId) {
      var prevFile = chunkFile(prevId);
      assert(prev && prev.getAttribute("href") === "chunk.html?id=" + encodeURIComponent(prevId), "previous href " + prevId);
      assert(prev.getAttribute("href").indexOf("#") === -1, "previous link stays on the chunk page");
      assert(prev.textContent.indexOf("Previous") === 0, "previous label");
      assert(prev.textContent.indexOf(prevFile.id) !== -1 && prev.textContent.indexOf(prevFile.title) !== -1, "previous id and title");
    } else {
      assert(!prev, "no previous link");
    }
    if (nextId) {
      var nextFile = chunkFile(nextId);
      assert(next && next.getAttribute("href") === "chunk.html?id=" + encodeURIComponent(nextId), "next href " + nextId);
      assert(next.getAttribute("href").indexOf("#") === -1, "next link stays on the chunk page");
      assert(next.textContent.indexOf("Next") === 0, "next label");
      assert(next.textContent.indexOf(nextFile.id) !== -1 && next.textContent.indexOf(nextFile.title) !== -1, "next id and title");
    } else {
      assert(!next, "no next link");
    }
  }
  function assertChunkPager(page, id) {
    var root = page.doc.getElementById("main");
    var html = root.innerHTML;
    var articleAt = html.indexOf("<article");
    var navs = pagersOf(root);
    assert(navs.length === 2, "pager above and below " + id + ", found " + navs.length);
    assert(html.indexOf('class="pager"') !== -1 && html.indexOf('class="pager"') < articleAt, "pager above " + id);
    assert(html.indexOf('class="pager"', articleAt) > articleAt, "pager below " + id);
    var backAt = html.indexOf('href="index.html#contents"');
    assert(backAt !== -1 && backAt < articleAt, "back to contents near the top of " + id);
    var order = course.chunkOrder;
    var i = order.indexOf(id);
    navs.forEach(function (nav) { assertPager(nav, order[i - 1], order[i + 1]); });
    assert(page.window.scrolled && page.window.scrolled[0] === 0 && page.window.scrolled[1] === 0, id + " scrolls to the top");
    assert(root.innerHTML.indexOf('data-chunk="' + id + '"') !== -1, "loaded chunk " + id);
  }

  assertChunkPager(chunk, "2.2");
  var across = await loadPage({ pathname: "/chunk.html", search: "?id=1.3" });
  assertChunkPager(across, "1.3");
  var first = await loadPage({ pathname: "/chunk.html", search: "?id=" + encodeURIComponent(course.chunkOrder[0]) });
  assertChunkPager(first, course.chunkOrder[0]);
  var lastId = course.chunkOrder[course.chunkOrder.length - 1];
  var last = await loadPage({ pathname: "/chunk.html", search: "?id=" + encodeURIComponent(lastId) });
  assertChunkPager(last, lastId);
  var followed = await loadPage({ pathname: "/chunk.html", search: "?id=2.3" });
  assert(followed.doc.title === "2.3 Deliberate practice: break your agent on purpose | " + course.title, "followed title");
  assert(followed.window.scrolled[1] === 0, "followed page scrolls to the top");

  console.log("ok: contents page, sidebar, pager, redirect and progress");
}

main().then(function () {
  if (failures) process.exit(1);
}).catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
