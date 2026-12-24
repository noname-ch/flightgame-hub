// The map: every bubble joined to the one it belongs to, drawn on a canvas. Drag to move, pinch or scroll to zoom,
// tap a bubble to fly to it. app.js makes the nodes and the panel; this only draws them and says what was tapped.
//
// A node: { name, label, kids: [node], parent, web, rust (counts: done, doing, total, part), size (how much is in it),
// pic (a URL), photo (pic is a photo, not a white shape), icon (an SVG path), leaf }.
//
// Every node has a circle of its own in the world, and in it its kids on one or two rings round it; their circles are
// a part of its size, and so on down. So whichever bubble you fly to, it looks the same: itself in the middle, what
// belongs to it round it. While a circle is small on the screen its kids are only dots round its bubble (`open` 0);
// as you come near it opens up (`open` 1).
"use strict";

function makeMap(canvas, { root, onTap, onSettle }) {
  const ctx = canvas.getContext("2d");
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  let W = 1, H = 1, top = 0;      // the canvas, and how much of its top the header covers
  let tall = 1;                   // the rings are ellipses that suit the screen: height by width
  let near = 180;                 // how big the circle of the bubble you are at is on the screen (px)
  let cam = { x: 0, y: 0, k: 1 }; // the middle of the view in the world, and px per unit
  let focus = root, picked = null, faded = null;
  let C = {};                     // colours
  let shown = [];                 // what the last frame drew, for taps
  let queued = false, flight = null;

  // ---------- where everything is ----------
  // `count` places the same way apart along an ellipse, the first in the direction `from`
  function along(rx, ry, count, from) {
    const N = 360, pts = [], len = [0];
    const t0 = Math.atan2(Math.sin(from) / ry, Math.cos(from) / rx);
    for (let i = 0; i <= N; i++) pts.push([rx * Math.cos(t0 + TAU * i / N), ry * Math.sin(t0 + TAU * i / N)]);
    for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const out = [];
    for (let j = 0, i = 0; j < count; j++) { const want = len[N] * j / count; while (len[i] < want) i++; out.push(pts[i]); }
    return out;
  }
  function place(n) {
    const up = n.parent ? Math.atan2(-n.at[1], -n.at[0]) : -Math.PI / 2; // (towards the bubble it hangs on: that place stays free)
    const kids = n.kids, slots = kids.length + (n.parent ? 1 : 0);
    const two = slots > 9;
    let spots;
    if (two) {
      // the inner ring turned so that its bubbles sit between the lines to the outer ones
      let best = -1;
      const some = Math.min(7, Math.round(slots * 0.34));
      for (let inner = Math.max(2, some - 1); inner <= some + 1; inner++) {
        const out = along(0.79, 0.79 * tall, slots - inner, up);
        for (let j = 0; j < 48; j++) {
          const ring = along(0.42, 0.42 * tall, inner, up + TAU * j / 48);
          let least = 1;
          for (const p of ring) for (const q of out) if (p[0] * q[0] + p[1] * q[1] > 0) least = Math.min(least, Math.abs(p[0] * q[1] - p[1] * q[0]) / Math.hypot(...q));
          least -= 0.01 * Math.abs(inner - some);
          if (least > best) { best = least; spots = [...out, ...ring]; }
        }
      }
    } else spots = along(0.68, 0.68 * tall, Math.max(slots, 3), up);
    n.back = n.parent ? spots.shift() : null;
    if (!two && kids.length < 3 && !n.parent) spots = spots.slice(0, kids.length);
    let gap = Infinity;
    const all = n.back ? [...spots, n.back] : spots;
    all.forEach((p, i) => all.forEach((q, j) => { if (j > i) gap = Math.min(gap, Math.hypot(p[0] - q[0], p[1] - q[1])); }));
    const room = Math.min(two ? 0.2 : 0.3, gap * 0.49);
    n.hub = two ? 0.19 : 0.23;                        // the bubble itself when open, by its circle
    n.reach = (two ? 0.79 : 0.68) * tall + room;      // how far down its kids reach
    n.wide = (two ? 0.79 : 0.68) + room;
    const most = Math.max(...kids.map(k => k.size), 1);
    // small on the screen: the kids are dots round it, with room for its name below
    const order = kids.map((k, i) => [i, (Math.atan2(spots[i][1], spots[i][0]) - Math.PI / 2 + TAU) % TAU]).sort((a, b) => a[1] - b[1]);
    const arc = TAU * 0.68, dot = Math.min(0.13, 0.86 * arc / Math.max(2, kids.length) * 0.44);
    order.forEach(([i], j) => {
      const a = Math.PI / 2 + (TAU - arc) / 2 + arc * (kids.length > 1 ? j / (kids.length - 1) : 0.5);
      kids[i].dot = [0.86 * Math.cos(a), 0.86 * Math.sin(a), dot];
    });
    kids.forEach((k, i) => {
      k.at = spots[i];
      k.room = room * (k.leaf ? 0.92 : 0.84 + 0.16 * Math.sqrt(k.size / most));
      if (k.kids.length) place(k);
      // its circle in the world: what is in it has to fit
      k.scale = k.room / (k.kids.length ? Math.max(1, k.reach, k.wide) : 1);
    });
  }
  function settle(n, x, y, s) { // places in the world
    n.x = x; n.y = y; n.s = s;
    for (const k of n.kids) settle(k, x + k.at[0] * s, y + k.at[1] * s, s * k.scale);
  }

  // ---------- pictures ----------
  const pictures = new Map();
  function picture(url) {
    let p = pictures.get(url);
    if (!p) {
      p = { img: new Image(), ok: false, tints: {} };
      p.img.onload = () => { p.ok = true; redraw(); };
      p.img.src = url;
      pictures.set(url, p);
    }
    return p.ok ? p : null;
  }
  function tinted(p, colour) { // a white shape in a colour
    if (p.tints[colour]) return p.tints[colour];
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), i = p.img, w = i.naturalWidth || 256, h = i.naturalHeight || 256, s = 256 / Math.max(w, h);
    g.drawImage(i, (256 - w * s) / 2, (256 - h * s) / 2, w * s, h * s);
    g.globalCompositeOperation = "source-in"; g.fillStyle = colour; g.fillRect(0, 0, 256, 256);
    return (p.tints[colour] = c);
  }
  const paths = new Map();
  const path = d => paths.get(d) || paths.set(d, new Path2D(d)).get(d);

  // ---------- drawing ----------
  function colours() {
    const s = getComputedStyle(document.documentElement), v = k => s.getPropertyValue(k).trim();
    C = { bg: v("--bg"), ink: v("--ink"), muted: v("--muted"), track: v("--track"), shape: v("--shape"), doing: v("--doing"),
      sky1: v("--sky-1"), sky2: v("--sky-2"), full: v("--full"), leaf: v("--leaf"), accent: v("--accent"), l: v("--ramp-l"), c: v("--ramp-c") };
    for (const p of pictures.values()) p.tints = {};
  }
  const hue = p => Math.round(40 + 110 * p ** 1.6);
  const ramp = p => `oklch(${C.l} ${C.c} ${hue(p)})`;
  const whole = n => { const t = n.web.total + n.rust.total; return t ? (n.web.done + n.rust.done) / t : 0; };

  // one app's line round the left (web) or the right (Rust) edge, from the bottom up
  function edge(x, y, r, c, side) {
    const g = 0.09, a0 = Math.PI / 2, span = Math.PI - 2 * g, dir = side === "web" ? 1 : -1;
    const arc = (p, q, colour, w) => {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.94, a0 + dir * (g + span * p), a0 + dir * (g + span * q), dir < 0);
      ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.stroke();
    };
    ctx.lineCap = "round";
    if (!c.total) { ctx.setLineDash([0, r * 0.16]); arc(0, 1, C.track, r * 0.05); ctx.setLineDash([]); return; }
    arc(0, 1, C.track, r * 0.12);
    if (c.doing) arc(c.part, c.part + c.doing / c.total, C.doing, r * 0.12);
    if (c.done) arc(0, c.part, ramp(c.part), r * 0.12);
  }
  function bubble(n, x, y, r) {
    const p = whole(n), done = p === 1;
    if (r < 6.5) { // a dot
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = p ? ramp(p) : C.track; ctx.fill();
      return;
    }
    const d = r * 0.81;
    ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fillStyle = C.bg; ctx.fill(); // (lines end at the bubble)
    ctx.beginPath(); ctx.arc(x, y, d, 0, TAU);
    if (done) ctx.fillStyle = C.full;
    else if (n.leaf) ctx.fillStyle = C.leaf;
    else { const g = ctx.createLinearGradient(x, y - d, x, y + d); g.addColorStop(0, C.sky1); g.addColorStop(1, C.sky2); ctx.fillStyle = g; }
    ctx.fill();
    const pic = n.pic && picture(n.pic), a = ctx.globalAlpha;
    if (pic && n.photo) {
      ctx.save(); ctx.clip(); ctx.drawImage(pic.img, x - d, y - d, 2 * d, 2 * d); ctx.restore();
    } else if (pic) {
      const s = d * 1.34;
      ctx.drawImage(tinted(pic, C.shape), x - s / 2, y - s / 2, s, s);
    } else if (n.icon && r > 9) {
      const s = d * 1.02 / 24;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-12, -12);
      ctx.globalAlpha = a * (p ? 1 : 0.55); ctx.strokeStyle = C.shape; ctx.lineWidth = 1.7; ctx.lineJoin = ctx.lineCap = "round";
      ctx.stroke(path(n.icon)); ctx.restore();
    }
    edge(x, y, r, n.web, "web");
    edge(x, y, r, n.rust, "rust");
    if (n === picked) { ctx.beginPath(); ctx.arc(x, y, r * 1.16, 0, TAU); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke(); }
    if (n.asked && r > 14) {
      const q = clamp(r * 0.3, 8, 13);
      ctx.beginPath(); ctx.arc(x + r * 0.74, y - r * 0.74, q, 0, TAU); ctx.fillStyle = C.accent; ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `700 ${q * 1.2}px B612, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(n.asked, x + r * 0.74, y - r * 0.74 + 0.5);
    }
  }
  const wraps = new Map();
  function lines(text, font, width) {
    const key = font + Math.round(width) + text;
    if (wraps.has(key)) return wraps.get(key);
    ctx.font = font;
    const out = [];
    for (const w of text.split(/\s+/)) {
      const last = out[out.length - 1];
      if (last && ctx.measureText(last + " " + w).width <= width) out[out.length - 1] = last + " " + w; else out.push(w);
    }
    if (out.length > 3) { out.length = 3; out[2] += "…"; }
    wraps.set(key, out);
    return out;
  }
  function label(l) {
    const font = `${l.bold ? 700 : 400} ${l.px}px B612, system-ui, sans-serif`;
    ctx.globalAlpha = l.a; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
    lines(l.text, font, l.w).forEach((s, i) => {
      ctx.font = font;
      const y = l.y + i * l.px * 1.2;
      ctx.strokeStyle = C.bg; ctx.lineWidth = 5; ctx.strokeText(s, l.x, y);
      ctx.fillStyle = l.quiet ? C.muted : C.ink; ctx.fillText(s, l.x, y);
    });
  }

  const midY = () => top + (H - top) / 2 - 8;
  const inside = (n, a) => { for (; n; n = n.parent) if (n === a) return true; return false; };
  const px = () => W > 640 ? 14 : 12;

  function draw() {
    queued = false;
    const now = performance.now();
    if (flight) {
      const t = clamp((now - flight.t0) / flight.ms, 0, 1);
      cam = flight.at(t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
      if (t === 1) flight = null;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    shown = [];
    const labels = [], cy = midY();
    // near the bubble you are at, what is outside it steps back
    const at = smooth(0.5, 0.86, focus.s * cam.k / near);

    // links first, then bubbles: two passes over the same places
    const todo = [];
    (function visit(n, x, y, s, named) { // (named: how much of its name shows)
      const mine = inside(n, focus), above = !mine && inside(focus, n);
      const a = mine ? 1 : above ? 1 - at : 1 - 0.9 * at;
      const open = n.kids.length ? smooth(near * 0.42, near * 0.8, s) : 0;
      const tiny = 1 - smooth(12, 34, s);
      const r = s * (n.leaf ? mix(0.64, 0.95, tiny) : mix(mix(0.6, 0.95, tiny), n.hub || 0.6, open));
      const dim = faded && faded(n) ? 0.22 : 1;
      const seen = x + s * 1.7 > 0 && x - s * 1.7 < W && y + s * 1.9 > 0 && y - s * 1.9 < H;
      if (!seen && s < near * 0.5) return;
      const me = { n, x, y, r, s, a: a * dim, open, named, links: [] };
      todo.push(me);
      if (s < 13 || !n.kids.length) return;
      for (const k of n.kids) {
        const kx = x + mix(k.dot[0], k.at[0], open) * s, ky = y + mix(k.dot[1], k.at[1], open) * s;
        const ks = s * mix(k.dot[2], k.scale, open);
        me.links.push([kx, ky, k, mine ? 1 : 1 - at]);
        visit(k, kx, ky, ks, open);
      }
    })(root, W / 2 + (root.x - cam.x) * cam.k, cy + (root.y - cam.y) * cam.k, root.s * cam.k, 1);

    ctx.lineCap = "round";
    const link = (x1, y1, x2, y2, n, a, w) => {
      const p = whole(n);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.globalAlpha = a;
      ctx.strokeStyle = C.track; ctx.stroke();
      if (p) { ctx.globalAlpha = a * 0.55; ctx.strokeStyle = ramp(p); ctx.stroke(); }
    };
    for (const b of todo) for (const [x, y, k, a] of b.links) if (a > 0.02)
      link(b.x, b.y, x, y, k, a * (faded && faded(k) ? 0.22 : 1), clamp(b.s * 0.014, 1, 4));
    // the way back: the bubble this one hangs on, at its place on the ring
    let back = null;
    if (focus.parent && at > 0) {
      const f = todo.find(b => b.n === focus);
      if (f) {
        back = { n: focus.parent, x: f.x + focus.back[0] * f.s, y: f.y + focus.back[1] * f.s, r: f.s * (focus.hub < 0.2 ? 0.1 : 0.13), s: 0, a: at, open: 0, named: 1, back: true };
        link(f.x, f.y, back.x, back.y, focus, at, clamp(f.s * 0.014, 1, 4));
      }
    }
    for (const b of back ? [...todo, back] : todo) {
      if (b.a < 0.02 || b.r < 1 || b.x + b.r < 0 || b.x - b.r > W || b.y + b.r < 0 || b.y - b.r > H) continue;
      ctx.globalAlpha = b.a;
      bubble(b.n, b.x, b.y, b.r);
      shown.push(b);
      const seen = smooth(13, 18, b.r) * b.a * smooth(0.3, 0.8, b.named);
      if (seen > 0.05) {
        const hub = b.n === focus && b.open > 0.5, small = W <= 640 && !hub && b.r < 25;
        labels.push({ text: b.n.label, x: b.x, y: b.y + b.r + (b.r > 30 ? 7 : 4), px: hub ? px() + 2 : small ? 11 : px(), bold: hub || (!b.n.leaf && !b.back), quiet: b.back,
          w: hub ? 170 : Math.max(W > 640 ? 104 : 74, b.s * 1.9), a: seen });
      }
    }
    labels.forEach(label);
    ctx.globalAlpha = 1;
    if (flight) redraw();
  }
  function redraw() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

  // ---------- flying ----------
  const view = n => ({ x: n.x, y: n.y, k: near / n.s });
  // from one view to another along the shortest way that feels even: out, across, in (van Wijk and Nuij, 2003)
  function route(a, b) {
    const w0 = W / a.k, w1 = W / b.k, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, q = 1.3, d = Math.sqrt(d2);
    if (d < 1e-9 * w0 || d < 1e-9 * w1) {
      const S = Math.log(w1 / w0) / q;
      return { S: Math.abs(S), at: t => ({ x: b.x, y: b.y, k: W / (w0 * Math.exp(q * t * S)) }) };
    }
    const b0 = (w1 * w1 - w0 * w0 + q ** 4 * d2) / (2 * w0 * q * q * d), b1 = (w1 * w1 - w0 * w0 - q ** 4 * d2) / (2 * w1 * q * q * d);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / q;
    return { S, at: t => {
      const s = t * S, u = w0 / (q * q * d) * (Math.cosh(r0) * Math.tanh(q * s + r0) - Math.sinh(r0));
      return { x: a.x + u * dx, y: a.y + u * dy, k: W / (w0 * Math.cosh(r0) / Math.cosh(q * s + r0)) };
    } };
  }
  function flyTo(n, jump) {
    const to = view(n);
    if (jump || matchMedia("(prefers-reduced-motion: reduce)").matches) { flight = null; cam = to; return redraw(); }
    const w = route(cam, to);
    flight = { at: t => t >= 1 ? to : w.at(t), t0: performance.now(), ms: clamp(w.S * 420, 260, 1500) };
    redraw();
  }

  // ---------- fingers and mouse ----------
  const fingers = new Map();
  let start = null, moved = false;
  const pos = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function zoom(x, y, by) {
    const most = near / Math.min(...leaves) * 1.2, k = clamp(cam.k * by, near / root.s * 0.6, most), cy = midY();
    cam = { x: cam.x + (x - W / 2) * (1 / cam.k - 1 / k), y: cam.y + (y - cy) * (1 / cam.k - 1 / k), k };
  }
  let leaves = [1];
  function keepIn() { // (never lose the map)
    const m = root.s * 1.1; cam.x = clamp(cam.x, root.x - m, root.x + m); cam.y = clamp(cam.y, root.y - m * tall, root.y + m * tall);
  }
  function gather() {
    const f = [...fingers.values()];
    start = f.length ? { x: f.reduce((s, p) => s + p[0], 0) / f.length, y: f.reduce((s, p) => s + p[1], 0) / f.length,
      d: f.length > 1 ? Math.hypot(f[0][0] - f[1][0], f[0][1] - f[1][1]) : 0 } : null;
  }
  canvas.addEventListener("pointerdown", e => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    if (!fingers.size) moved = false;
    fingers.set(e.pointerId, pos(e)); if (fingers.size > 1) moved = true;
    gather(); start.x0 = start.x; start.y0 = start.y;
  });
  canvas.addEventListener("pointermove", e => {
    if (!fingers.has(e.pointerId)) { canvas.style.cursor = hit(...pos(e)) ? "pointer" : "grab"; return; }
    fingers.set(e.pointerId, pos(e));
    const was = start; gather(); start.x0 = was.x0; start.y0 = was.y0;
    if (!moved && Math.hypot(start.x - was.x0, start.y - was.y0) < 8) { start.x = was.x; start.y = was.y; return; }
    moved = true; flight = null;
    cam.x -= (start.x - was.x) / cam.k; cam.y -= (start.y - was.y) / cam.k;
    if (was.d && start.d) zoom(start.x, start.y, start.d / was.d);
    keepIn(); redraw();
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return;
    if (!fingers.size && !moved && e.type === "pointerup") { const n = hit(...pos(e)); if (n) onTap(n); }
    else if (!fingers.size && moved) where();
    const was = start; gather(); if (start) { start.x0 = was.x0; start.y0 = was.y0; }
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  let still = 0;
  canvas.addEventListener("wheel", e => {
    e.preventDefault(); flight = null;
    zoom(...pos(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0018))); keepIn(); redraw();
    clearTimeout(still); still = setTimeout(where, 260);
  }, { passive: false });

  // the bubble at a place: the nearest by its size, and never a target smaller than a fingertip
  function hit(x, y) {
    let best = null, least = 1;
    for (const b of shown) {
      if (b.r < 7 || b.a < 0.15) continue;
      const d = Math.hypot(b.x - x, b.y - y) / Math.max(b.r * 1.08, 22);
      if (d < least) { least = d; best = b.n; }
    }
    return best;
  }
  // after moving about by hand: which bubble are you at now?
  function where() {
    let n = focus;
    while (n.parent && n.s * cam.k < near * 0.5) n = n.parent;
    for (let next = n; next;) {
      n = next;
      next = n.kids.find(k => k.kids.length && k.s * cam.k > near * 0.72 && Math.hypot(k.x - cam.x, k.y - cam.y) < k.s * 1.05);
    }
    if (n !== focus) { focus = n; picked = null; onSettle(n); redraw(); }
  }

  function resize() {
    const b = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = b.width; H = b.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    top = parseFloat(getComputedStyle(canvas).getPropertyValue("--under")) || 0;
    const h = H - top;
    tall = clamp(h / W, 0.72, 1.62);
    root.at = [0, 0]; place(root); settle(root, 0, 0, 1);
    near = clamp(Math.min(W / 2 - 4, (h / 2 - 26) / (0.68 * tall + 0.3)), 165, 600); // (on a very small screen: drag to see the rest)
    leaves = []; (function all(n) { if (n.kids.length) { leaves.push(n.s); n.kids.forEach(all); } })(root);
    cam = view(focus); flight = null;
    draw();
  }
  colours();
  resize();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { colours(); redraw(); });
  new ResizeObserver(resize).observe(canvas);
  document.fonts?.ready.then(() => { wraps.clear(); redraw(); });
  for (const w of [400, 700]) document.fonts?.load(`${w} 14px B612`).then(() => { wraps.clear(); redraw(); }).catch(() => {});

  return {
    // fly to a node; a leaf stays with the bubble it hangs on and is only marked
    go(n, jump) {
      picked = n.kids.length ? null : n;
      const to = n.kids.length ? n : n.parent;
      focus = to; flyTo(to, jump);
    },
    fade(fn) { faded = fn; redraw(); },
    shown: () => shown,
  };
}
