// Makes the bubbles out of board.json and says what is in the one you are at; map.js draws them.
// Flightgame > its parts and the planes > topics or families > planes > features. Every bubble has two lines round its
// edge: left the web game, right the Rust app. The more is done, the longer and the greener.
// The address says where you are: #planes, #planes/a350-900 (or #planes/a359), #planes/a350-900/gear-doors, #left/rust.
"use strict";
const REPO = "noname-ch/flightgame-hub";
const GAME = "https://noname-ch.github.io/flightgame/"; // the planes' pictures come from the web game
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const STATE = { done: "done", doing: "being worked on", no: "not there yet", na: "not needed there", unknown: "not checked yet" };
const MARK = { done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', doing: "", no: "", na: "–", unknown: "?" };
const ASKS = [
  ["add", "Add it / make it work"],
  ["fix", "Something is wrong"],
  ["doing", "I'm working on it"],
  ["done", "It's done"],
  ["other", "Something else"],
];
const fullName = f => (f.plane ? f.plane + " · " : "") + f.name;

// The names on the bubbles of the features every plane has (the game's own have a `short` in board.json)
const SHORT = {
  "Own 3D model": "3D model", "In the game: flies in 3D with liveries": "Liveries", "In the game: flies in 3D in its own paint": "Own paint", "Fly it yourself": "Fly it",
  "Realistic 3D cockpit": "3D cockpit", "Working buttons and systems": "Buttons", "Cockpit sounds: GPWS, callouts, warnings": "Cockpit sounds",
  "Own detailed 3D model with turning fans": "Turning fans", "Afterburner flames": "Afterburner",
};
// What is drawn in a bubble without a picture: the first that fits its name (24 x 24 line drawings)
const ICONS = [
  [/gear/i, "M12 2v9M8 2h8M12 11l-5 4M12 11l5 4M7 15a3 3 0 1 0 .01 0M17 15a3 3 0 1 0 .01 0"],
  [/sound|engines$/i, "M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4"],
  [/fan|propeller/i, "M12 12m-1.8 0a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M12 10.2C9 6 11 3 13 3c2.5 0 2 4-1 7.2M13.6 13c5.2.4 6.8 3.6 5.8 5.3-1.3 2.2-4.5-.3-5.8-5.3M10.4 13c-2.2 4.8-5.8 5-6.8 3.3-1.3-2.2 2.5-3.6 6.8-3.3"],
  [/fire|afterburner|crash/i, "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5 .3 2 1.3 2.5 2 3C11 9 10.5 6 12 3z"],
  [/break|strike|fuselage/i, "M3 9l7 1 1-4 3 5 7 1M3 15l6-1 2 4 2-5 8 1"],
  [/fly it|hand flying|flying/i, "M5 8v4.5A3.5 3.5 0 0 0 8.5 16h7a3.5 3.5 0 0 0 3.5-3.5V8M12 16v5M9.5 12h5"],
  [/button|knob|fcu|pedestal|panel|autopilot/i, "M4 7h9M17 7h3M15 5a2 2 0 1 0 .01 0M4 17h3M11 17h9M9 15a2 2 0 1 0 .01 0"],
  [/cockpit|view|layout/i, "M12 4a8.5 8.5 0 0 0-7.3 12.8h14.6A8.5 8.5 0 0 0 12 4zM12 13l3.5-4M7 12.5h.01M12 7.5h.01M17 12.5h.01"],
  [/radio|multiplayer|rooms/i, "M12 12h.01M8.8 15.2a4.5 4.5 0 0 1 0-6.4M15.2 8.8a4.5 4.5 0 0 1 0 6.4M6 18a8.5 8.5 0 0 1 0-12M18 6a8.5 8.5 0 0 1 0 12"],
  [/photo|picture|film/i, "M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10a3.5 3.5 0 1 0 .01 0"],
  [/drop|rain|wet|water/i, "M12 3.5c3 4 5.5 6.8 5.5 10.5a5.5 5.5 0 0 1-11 0c0-3.7 2.5-6.5 5.5-10.5zM9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"],
  [/cloud|weather|storm|puff|climate|wind and|gust/i, "M7.5 18a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17.6 11 3.5 3.5 0 0 1 17.5 18z"],
  [/light|sun/i, "M12 8a4 4 0 1 0 .01 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"],
  [/tree|forest|grass/i, "M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5"],
  [/town|house|home/i, "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5"],
  [/terrain|landscape|horizon|scenery/i, "M2.5 19l6.5-11 4 6.5 2.5-3.5 6 8zM16 6a1.5 1.5 0 1 0 .01 0"],
  [/runway|airport/i, "M8.5 3L5 21M15.5 3L19 21M12 4v2.5M12 10v3M12 16.5V20"],
  [/aircraft|3d view/i, "M12 3c1 0 1.5 1.5 1.5 3v3.5l7 4.5v2l-7-2v4l2.5 2v1.5L12 20.5l-4 1V20l2.5-2v-4l-7 2v-2l7-4.5V6c0-1.5.5-3 1.5-3z"],
  [/world|map/i, "M12 3a9 9 0 1 0 .01 0M3 12h18M12 3c-5 5.5-5 12.5 0 18M12 3c5 5.5 5 12.5 0 18"],
  [/loan|profit|market|business/i, "M12 3a9 9 0 1 0 .01 0M15 8.8c-.6-1-1.7-1.5-3-1.5-3.8 0-3.8 4.4 0 4.7 4 .3 4 5-.1 5-1.4 0-2.5-.6-3.1-1.7M12 5.5v13"],
  [/time/i, "M12 3a9 9 0 1 0 .01 0M12 7v5.3l3.5 2"],
  [/save/i, "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"],
  [/rival|airlines|steep|stall/i, "M4 17c5 0 5-10 9-10 3 0 3 4 7 4M4 21h16"],
  [/story|mission|career|playing|tablet/i, "M6 3v18M6 4h11l-2.5 3.5L17 11H6"],
  [/menu|look|start screen/i, "M4 5h16v14H4zM4 9h16M8 13h8M8 16h5"],
  [/event/i, "M12 3.5L21.5 20h-19zM12 10v4.5M12 17.3h.01"],
  [/bug/i, "M8 10a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0zM12 11v8M4 13h4M16 13h4M5 7l3 2M19 7l-3 2M5 19l3-2M19 19l-3-2"],
  [/phone/i, "M7.5 3h9v18h-9zM11 18h2"],
  [/window|glass|charm|seat/i, "M7.5 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5.5 13.5h13"],
  [/paint|liver/i, "M12 3.5a8.5 8.5 0 1 0 0 17c2 0 1.8-1.7 1.2-2.7-.7-1.3.2-2.3 1.5-2.3h2.3a3.5 3.5 0 0 0 3.5-3.5c0-4.7-3.8-8.5-8.5-8.5zM8 11h.01M12 8h.01M16 10.5h.01"],
];
const FAMILY = { "Bombardier and de Havilland Canada": "Bombardier and DHC", "Douglas / McDonnell Douglas jets": "Douglas jets" }; // (shorter on the bubble)
const iconFor = name => (ICONS.find(([r]) => r.test(name)) || [])[1];

let updated = null;
Promise.all([
  fetch("board.json", { cache: "no-cache" }).then(r => { updated = r.headers.get("last-modified"); return r.json(); }),
  fetch(`https://api.github.com/repos/${REPO}/issues?labels=request&state=open&per_page=100`)
    .then(r => r.ok ? r.json() : []).catch(() => []),
]).then(([B, issues]) => start(B, issues)).catch(e => {
  $("panel").innerHTML = `<p class="empty">Could not load the board (${esc(e.message)}). Reload the page to try again.<br>
    Opened as a file? Run <code>python3 -m http.server</code> in the repo and open http://localhost:8000.</p>`;
});

// A request issue ends with "feature: …" and "app: …" lines (written by the dialog below).
function parseRequest(i) {
  const get = k => ((i.body || "").match(new RegExp(`^${k}:\\s*(.+)$`, "mi")) || [])[1]?.trim();
  return { n: i.number, url: i.html_url, title: i.title, by: i.user?.login, feature: get("feature"), app: get("app"),
    text: (i.body || "").split(/\n---\n/)[0].trim() };
}

function start(B, issues) {
  const apps = B.apps.filter(a => !a.in); // (an app that is part of another one has no line of its own)
  const reqs = (Array.isArray(issues) ? issues : []).filter(i => !i.pull_request).map(parseRequest);
  const askedOf = (f, a) => reqs.filter(r => r.feature === fullName(f) && (!a || r.app === a.key)).length;

  // ---------- the bubbles ----------
  const feats = [], nodes = {}; // nodes by address
  function count(rows, key) {
    const c = { done: 0, doing: 0, no: 0, unknown: 0, na: 0 };
    for (const f of rows) c[f[key] in c ? f[key] : "unknown"]++;
    c.total = rows.length - c.na;
    c.part = c.total ? c.done / c.total : 0;
    return c;
  }
  function node(path, name, parent, more) {
    const n = { path, name, label: name, parent, kids: [], rows: [], ...more };
    while (nodes[n.path]) n.path += "-2";
    nodes[n.path] = n;
    if (parent) parent.kids.push(n);
    return n;
  }
  const src = pic => pic && (pic.includes("/") ? pic : `${GAME}models/icons/${pic}.webp`);
  const look = pic => ({ pic: src(pic), photo: /\.jpg$/.test(pic || "") });
  const leaf = (f, parent) => {
    if (apps.every(a => f[a.key] === "na")) return; // (needed nowhere: only in the list)
    const short = f.short || SHORT[f.name] || f.name.replace(/\s*[(:].*$/, "").split(", ")[0];
    const model = short === "3D model" && parent.pic; // (a plane's model: the plane)
    // the updated model hangs under the plane's 3D model, which is only finished when both are
    const up = f.name === "Updated 3D model" && nodes[`${parent.path}/3d-model`];
    if (up) {
      if (up.leaf) { up.leaf = false; up.name = up.label; }
      up.rows.push(f);
      node(`${up.path}/updated`, f.name, up, { label: "Updated", leaf: true, rows: [f], icon: iconFor(f.name) });
      return;
    }
    // a row with `under` hangs on another bubble of its plane (3D cockpit, Landing gear)
    if (f.under) {
      const path = `${parent.path}/${f.under}`, title = (f.under[0].toUpperCase() + f.under.slice(1)).replace(/-/g, " ");
      const over = nodes[path] || node(path, title, parent, { icon: iconFor(title) });
      if (over.leaf) { over.leaf = false; over.name = over.label; }
      over.rows.push(f);
      node(`${path}/${slug(short.split(" ")[0])}`, f.name, over, { label: short, leaf: true, rows: [f], icon: iconFor(f.name) });
      return;
    }
    node(`${parent.path}/${slug(short)}`, f.name, parent, { label: short, leaf: true, rows: [f], ...(model ? { pic: parent.pic } : { icon: iconFor(short) || iconFor(f.name) }) });
  };
  // a plane's name on its bubble: without the maker where the rest says enough (DC-10-30, Tu-154, E190)
  const plain = s => { const r = s.replace(/^(McDonnell Douglas|Hawker Siddeley|de Havilland|[^ ]+) /, ""); return /^[A-Z][A-Za-z]{0,3}[- ]?\d/.test(r) ? r : s; };

  const root = node("", "Flightgame", null, look("img/flightgame.jpg"));
  const isPlane = g => g.section === "Aircraft";
  const planeGroups = B.groups.filter(isPlane);
  const hangar = node("planes", "Planes", root, look((planeGroups.find(g => g.name === "A380-800") || {}).pic));
  const planes = {};
  for (const g of planeGroups) {
    const family = g.family || "Other planes", fp = "planes/" + slug(family);
    const fam = nodes[fp] || node(fp, family, hangar, { label: FAMILY[family] || family, ...look(g.pic) });
    planes[g.name] = node("planes/" + slug(g.name), g.name, fam, { label: plain(g.name), plane: true, code: g.code, ...look(g.pic) });
  }
  const own = g => g.features.map(f => { const x = { ...f, group: g.name }; x.i = feats.push(x) - 1; return x; });
  const parts = [];
  for (const g of B.groups) {
    if (isPlane(g)) { planes[g.name].rows.unshift(...own(g)); continue; }
    const part = node(slug(g.name), g.name, root, { ...look(g.pic) });
    if (!part.pic) part.icon = iconFor(g.name);
    part.rows = own(g); parts.push(part);
    for (const f of part.rows) {
      const p = `${part.path}/${slug(f.topic || "")}`;
      f.home = f.topic ? nodes[p] || node(p, f.topic, part, { icon: iconFor(f.topic) }) : part;
      if (f.topic) f.home.rows.push(f);
      leaf(f, f.home);
      for (const name of f.planes || []) planes[name]?.rows.push(f); // (it counts on these planes' pages too)
    }
  }
  for (const p of Object.values(planes)) for (const f of p.rows) { if (f.plane) f.home = p; leaf(f, p); }
  for (const p of Object.values(planes)) p.parent.rows.push(...p.rows.filter(f => f.plane));
  hangar.rows = feats.filter(f => f.plane); root.rows = feats;
  for (const n of Object.values(nodes)) {
    for (const a of apps) n[a.key] = count(n.rows, a.key);
    n.size = n.rows.length;
    n.asked = n.rows.reduce((s, f) => s + askedOf(f), 0);
  }

  // ---------- the panel ----------
  const whole = n => { const t = n.web.total + n.rust.total; return t ? (n.web.done + n.rust.done) / t : 0; };
  const hue = p => Math.round(40 + 110 * p ** 1.6);
  const dot = n => `--dot:${whole(n) ? `oklch(var(--ramp-l) var(--ramp-c) ${hue(whole(n))})` : "var(--track)"}`;
  const pct = c => c.done === c.total ? 100 : Math.min(99, Math.round(100 * c.part));
  const short = a => a.name.replace(/ (game|app)$/, "");
  const head = (title, small = "") => `<div class="head"><h2>${title}${small ? ` <small>${small}</small>` : ""}</h2>${apps.map(a => `<span>${esc(short(a))}</span>`).join("")}</div>`;

  function nums(n) {
    return `<div class="nums">${apps.map(a => {
      const c = n[a.key], li = (k, word) => c[k] ? `<li><b>${c[k]}</b> ${word}</li>` : "";
      if (n.leaf) return "";
      return `<div class="num"><b>${esc(a.name)}</b><div>${c.total ? `<b class="pct" style="--h:${hue(c.part)}">${pct(c)}%</b><span>${c.done} of ${c.total}</span>` : "<span>Not needed</span>"}</div>
        <ul>${li("doing", "being worked on")}${li("no", "missing")}${li("unknown", "not checked")}</ul></div>`;
    }).join("")}</div>`;
  }
  function mark(f, a) {
    const s = f[a.key] in STATE ? f[a.key] : "unknown", who = f.who?.[a.key], r = askedOf(f, a);
    const tip = `${a.name}: ${STATE[s]}${who ? ` (${who})` : ""}. Ask for something`;
    return `<button class="st ${s}" data-i="${f.i}" data-app="${a.key}" title="${esc(tip)}" aria-label="${esc(tip)}">${MARK[s]}${r ? `<i>${r}</i>` : ""}</button>`;
  }
  const row = (f, small) => `<li class="row"><div>${esc(f.name)}${small ? `<small>${small}</small>` : ""}${f.note ? `<small>${esc(f.note)}</small>` : ""}</div>${apps.map(a => mark(f, a)).join("")}</li>`;
  const list = (title, rows, small) => rows.length ? head(title) + `<ul class="rows">${rows.map(f => row(f, small?.(f))).join("")}</ul>` : "";
  const open = (f, keys = apps.map(a => a.key)) => keys.some(k => !["done", "na"].includes(f[k]));
  function features(rows, small) {
    const todo = rows.filter(f => open(f)), not = rows.filter(f => apps.every(a => f[a.key] === "na"));
    return list("Still to do", todo, small) + list("Done", rows.filter(f => !todo.includes(f) && !not.includes(f)), small) + list("Not needed", not, small);
  }
  const inside = n => head("Inside", n.kids.length).replace("head", "head many") + `<ul class="rows many">${n.kids.map(k => `<li class="row"><a href="#${k.path}">${esc(k.name)}</a>${apps.map(a => {
    const c = k[a.key]; return `<span class="${c.total && c.done === c.total ? "all" : ""}">${c.total ? `${c.done}/${c.total}` : "–"}</span>`; }).join("")}</li>`).join("")}</ul>`;
  const link = n => `<a href="#${n.path}">${esc(n.name)}</a>`;

  const LEFT = Object.fromEntries(apps.map(a => ["left/" + a.key, { app: a, name: `Left in the ${a.key === "web" ? "web game" : a.name}`, rows: feats.filter(f => open(f, [a.key])) }]));
  const day = updated && new Date(updated);
  const foot = `<p class="foot">${day && !isNaN(day) ? `Updated ${day.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. ` : ""}The list is <a href="https://github.com/${REPO}/blob/main/board.json">board.json</a> on GitHub.</p>`;

  function home() {
    return `<p class="say">Left edge of a bubble: the web game. Right edge: the Rust app. The longer and greener the line, the more works. Tap a bubble to fly to it, drag to move, pinch or scroll to zoom.</p>`
      + inside(root)
      + `<h2>What is left</h2><div class="pills">${Object.entries(LEFT).map(([k, l]) => `<a class="pill" href="#${k}">${esc(l.app.name)} <span>${l.rows.length}</span></a>`).join("")}</div>`
      + (reqs.length ? `<h2>Asked for</h2><ul class="rows asks">${reqs.map(r => `<li><a href="${esc(r.url)}">${esc(r.feature || r.title)}</a>
          <small>${esc(apps.find(a => a.key === r.app)?.name || r.app || "")}${r.text ? `: ${esc(r.text.slice(0, 140))}` : ""}</small></li>`).join("")}</ul>` : "")
      + `<h2>Links</h2><div class="pills">${apps.map(a => (a.live ? `<a class="pill" href="${esc(a.live)}">Play the ${esc(a.name.toLowerCase())}</a>` : "") + `<a class="pill" href="https://github.com/${esc(a.repo)}">${esc(short(a))} on GitHub</a>`).join("")}</div>`;
  }
  function leafPanel(n) {
    const f = n.rows[0], on = (f.planes || []).map(p => planes[p]).filter(Boolean);
    return `<div class="nums">${apps.map(a => { const s = f[a.key] in STATE ? f[a.key] : "unknown";
        return `<div class="one">${mark(f, a)}<div><b>${esc(a.name)}</b><small>${STATE[s]}${f.who?.[a.key] ? ` (${esc(f.who[a.key])})` : ""}</small></div></div>`; }).join("")}</div>
      <p class="say">${esc(f.name)}.${f.note ? ` ${esc(f.note)}.` : ""}</p><p class="say">Tap a mark to ask for a change.</p>
      ${on.length ? `<h2>Planes that have it</h2><div class="pills">${on.map(p => `<a class="pill" href="#${p.path}">${esc(p.name)}</a>`).join("")}</div>` : ""}`;
  }
  function leftPanel(l) {
    const ps = new Map();
    for (const f of l.rows) if (f.plane) ps.set(f.name, [...(ps.get(f.name) || []), f]);
    return `<p class="say">${l.rows.length} features. On the map the finished bubbles are faded.</p>` + list("The game", l.rows.filter(f => !f.plane), f => link(f.home))
      + [...ps].map(([name, fs]) => `<h2>${esc(name)} <small>${fs.length} ${fs.length > 1 ? "planes" : "plane"}</small></h2><div class="pills">${fs.map(f => `<a class="pill" href="#${planes[f.plane].path}">${esc(f.plane)}</a>`).join("")}</div>`).join("");
  }

  const toEnd = () => { $("crumbs").scrollLeft = 9999; };
  document.fonts?.ready.then(toEnd);
  function panel(path) {
    const n = nodes[path], l = LEFT[path], at = n || root;
    const chain = []; for (let p = at; p; p = p.parent) chain.unshift(p);
    $("crumbs").innerHTML = chain.map((p, i) => `<a href="#${p.path}" style="${dot(p)}"${i === chain.length - 1 ? ' aria-current="page"' : ""}>${esc(p.label)}</a>`).join("");
    toEnd();
    const body = l ? leftPanel(l) : n === root ? home() : n.leaf ? leafPanel(n)
      : (n.kids.some(k => !k.leaf) ? inside(n) : "") + (n === hangar || n.parent === hangar ? "" : features(n.rows) + '<p class="say">Tap a mark to ask for a change.</p>');
    $("panel").innerHTML = `<button id="grip" aria-label="Show or hide the details"></button><h1>${esc(l ? l.name : n.leaf ? n.label : n.name)}</h1>${n?.leaf ? `<small>${n.parent.plane || n.parent.parent === root ? link(n.parent) : `${link(n.parent.parent)}, ${link(n.parent)}`}</small>` : ""}${l ? "" : nums(n)}${body}${foot}`;
    document.title = path === "" ? "Flightgame status" : `${l ? l.name : n.leaf ? `${n.parent.label}: ${n.label}` : n.name} · Flightgame status`;
  }

  // ---------- going from bubble to bubble ----------
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const here = () => { try { return decodeURIComponent(location.hash.slice(1)).replace(/^\/|\/$/g, ""); } catch { return ""; } };
  function resolve(path) {
    if (nodes[path] || LEFT[path]) return path;
    const [, code, rest = ""] = path.match(/^(?:planes\/)?([^/]+)(\/.+)?$/) || []; // (#planes/a359 and #a350-900 find the A350-900 too)
    const hit = nodes["planes/" + slug(code || "")] || Object.values(planes).find(p => p.code && slug(p.code) === slug(code || ""));
    return hit ? (nodes[hit.path + rest] ? hit.path + rest : hit.path) : "";
  }
  let now = null;
  const map = makeMap($("map"), {
    root,
    onTap(n) {
      if (n.path === now) return $("grip")?.click(); // (the one you are at: show its details)
      location.hash = n.path;
    },
    onSettle(n) { now = n.path; history.replaceState(null, "", "#" + n.path); panel(n.path); },
  });
  function go() {
    const path = resolve(here());
    if (path === now) return;
    const first = now === null;
    now = path;
    panel(path);
    if (scrollY) scrollTo({ top: 0, behavior: calm() });
    $("panel").scrollTop = 0;
    const l = LEFT[path];
    map.fade(l ? k => !open2(k, l.app.key) : null);
    map.go(l ? root : nodes[path], first);
  }
  const open2 = (n, key) => n[key].done < n[key].total;
  addEventListener("hashchange", go);
  document.addEventListener("click", e => {
    if (e.target.closest("#grip")) return scrollTo({ top: scrollY > 40 ? 0 : innerHeight * 0.62, behavior: calm() });
    const b = e.target.closest("button.st");
    if (b) return ask(feats[+b.dataset.i], apps.find(a => a.key === b.dataset.app));
    if (e.target.closest("#lens")) { document.body.classList.toggle("finding") ? $("q").focus() : close(); return; }
    if (!e.target.closest(".find")) close();
  });

  // ---------- search ----------
  const all = Object.values(nodes).filter(n => n !== root).map(n => {
    const chain = []; for (let p = n.parent; p && p !== root; p = p.parent) chain.unshift(p.label);
    const f = n.leaf && n.rows[0];
    return { n, where: chain.join(", "), hay: `${n.name} ${n.label} ${n.code || ""} ${n.plane || n.leaf ? `${n.parent.name} ${n.parent.code || ""}` : ""} ${f ? f.note || "" : ""}`.toLowerCase() };
  });
  let hits = [], pick = 0;
  function search() {
    const words = $("q").value.toLowerCase().split(/\s+/).filter(Boolean);
    const rank = x => (x.n.leaf ? 2 : 0) + (words.every(w => x.n.label.toLowerCase().includes(w)) ? 0 : 1);
    hits = words.length ? all.filter(x => words.every(w => x.hay.includes(w))).sort((a, b) => rank(a) - rank(b)).slice(0, 30) : [];
    pick = 0;
    $("hits").hidden = !words.length;
    $("hits").innerHTML = hits.map(({ n, where }, i) => `<li class="${i === pick ? "on" : ""}"><a href="#${n.path}" style="${dot(n)}">${esc(n.leaf ? n.label : n.name)}<small>${esc(where)}</small></a></li>`).join("")
      || `<li><p class="muted">Nothing by that name. Try a plane (a350, 737) or a part (gear, cockpit, sounds).</p></li>`;
  }
  function close() { document.body.classList.remove("finding"); $("hits").hidden = true; $("q").value = ""; $("q").blur(); }
  $("q").addEventListener("input", search);
  $("q").addEventListener("keydown", e => {
    if (e.key === "Escape") close();
    if (e.key === "Enter" && hits[pick]) { location.hash = hits[pick].n.path; close(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); pick = Math.max(0, Math.min(hits.length - 1, pick + (e.key === "ArrowDown" ? 1 : -1)));
      [...$("hits").children].forEach((li, i) => { li.classList.toggle("on", i === pick); if (i === pick) li.scrollIntoView({ block: "nearest" }); });
    }
  });
  $("hits").addEventListener("click", e => { if (e.target.closest("a")) setTimeout(close); });
  go();

  // ---------- asking for something: a GitHub issue labelled "request" that agents read ----------
  const dlg = $("ask");
  function ask(f, a) {
    const s = f[a.key] in STATE ? f[a.key] : "unknown", name = fullName(f);
    const existing = reqs.filter(r => r.feature === name && r.app === a.key);
    const pre = s === "done" ? "fix" : s === "doing" ? "other" : "add";
    dlg.innerHTML = `<form method="dialog">
      <h3>${esc(name)}</h3>
      <p class="muted">${esc(a.name)}: ${STATE[s]}${f.who?.[a.key] ? ` (${esc(f.who[a.key])})` : ""}${existing.length ? `. Already asked: ${existing.map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener">#${r.n}</a>`).join(", ")}` : ""}</p>
      ${ASKS.map(([k, l]) => `<label><input type="radio" name="ask" value="${k}" ${k === pre ? "checked" : ""}> ${l}</label>`).join("")}
      <textarea name="text" rows="3" aria-label="What should happen" placeholder="What should happen? e.g. the fuel pumps on the overhead don't do anything"></textarea>
      <div class="pills">
        <button type="button" class="pill go" id="sendAsk">Send request</button>
        <button type="button" class="pill" id="copyAsk">Copy for an agent</button>
        <button value="cancel" class="pill">Cancel</button>
      </div>
      <p class="muted" style="margin:14px 0 0">“Send request” opens a filled-in GitHub issue. Press Create there.</p>
    </form>`;
    const build = () => {
      const fd = new FormData(dlg.querySelector("form"));
      const k = fd.get("ask"), text = (fd.get("text") || "").trim();
      const what = ASKS.find(x => x[0] === k)[1];
      const title = `[${a.name}] ${name}: ${text ? text.split("\n")[0].slice(0, 70) : what.toLowerCase()}`;
      const body = `${text || what}\n\n---\nfeature: ${name}\napp: ${a.key}\nask: ${k}\nstate-now: ${s}\n`;
      return { title, body };
    };
    dlg.querySelector("#sendAsk").onclick = () => {
      const { title, body } = build();
      window.open(`https://github.com/${REPO}/issues/new?` + new URLSearchParams({ title, body, labels: "request" }), "_blank", "noopener");
      dlg.close();
    };
    dlg.querySelector("#copyAsk").onclick = async e => {
      const { title, body } = build();
      try {
        await navigator.clipboard.writeText(`Flightgame request (${REPO}): ${title}\n\n${body}`);
        e.target.textContent = "Copied";
      } catch { e.target.textContent = "Could not copy"; }
    };
    dlg.showModal();
  }
}
