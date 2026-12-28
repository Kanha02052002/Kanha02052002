// All of GitHub, then my system, then a project, then its folders and files. Every level is a scene; going in is a flight.
"use strict";
(async () => {
  const $ = id => document.getElementById(id), canvas = $("c"), ctx = canvas.getContext("2d"), names = $("names"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [projects, sky, stack] = await Promise.all(["projects.json", "sky.json", "../stack.json"].map(f => { const get = () => fetch(f).then(r => { if (!r.ok) throw Error(`${f}: ${r.status}`); return r.json(); }); return get().catch(() => new Promise(r => setTimeout(r, 600)).then(get)); }));
  const byName = new Map(projects.map(p => [p.name, p])), logos = new Map(stack.filter(t => t.logo).map(t => [t.name, "../" + t.logo])), HUB = "https://github.com/" + sky.name, TAU = Math.PI * 2;
  const TINT = { Python: "#5aa0e6", "Jupyter Notebook": "#f59a4a", HTML: "#f0714a", JavaScript: "#f2d75c", TypeScript: "#59d0c2", CSS: "#a582e8", Rust: "#d9a07c" }, PLAIN = "#aeb9c9", tint = l => TINT[l] || PLAIN;
  const KIND = { py: "Python", ipynb: "Jupyter Notebook", html: "HTML", js: "JavaScript", jsx: "JavaScript", ts: "TypeScript", tsx: "TypeScript", css: "CSS", rs: "Rust" }, WORLD = ["#7f9fc9", "#c98f6b", "#8fb59a", "#b9a0c9", "#c9b57a", "#7fb8bd", "#c57f86"];
  const total = projects.reduce((s, p) => s + p.commits, 0), many = (n, w) => `${n.toLocaleString("en")} ${w}${n === 1 ? "" : "s"}`, nice = d => new Date(d + "T00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  let seed = 11; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }, bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;

  // ---- the window: the scene sits beside the text, or above it on a phone
  let W, H, dpr, cx, cy, ax, ay;
  function fit() {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr;
    const tall = W <= 860; cx = tall ? W / 2 : 300 + (W - 300) / 2; cy = tall ? 56 + (H * .64 - 56) / 2 : H / 2 + 12; ax = (tall ? W / 2 : (W - 300) / 2) - (tall ? 34 : 80); ay = Math.min(tall ? (H * .64 - 56) / 2 - 34 : H / 2 - 84, ax * (tall ? 1.25 : .62));
  }
  function dock() { const home = W <= 860 ? $("info") : document.body; if ($("time").parentNode !== home) home === document.body ? home.insertBefore($("time"), document.querySelector("footer")) : $("info").insertBefore($("time"), $("do")); }
  fit(); dock(); addEventListener("resize", () => { fit(); dock(); bars(); place(true); });

  // ---- scenes. A body lives at (u, v) in a flat unit disc that turns slowly and is squashed to fit the window
  const spot = (r, a) => ({ u: r * Math.cos(a), v: r * Math.sin(a) });
  function universe() {
    const bodies = [{ id: "me", name: "I'm here", note: `Number ${sky.number.toLocaleString("en")}`, ...sky.me, size: 5, look: "me", colour: "#ff9d4d", to: ["me"], first: true }];
    for (const m of sky.marks) bodies.push({ id: "m" + m.name, name: m.name, ...m, size: 2.6, look: "dot", colour: "#fff" });
    for (const g of sky.guests) bodies.push({ id: "g" + g.name, name: g.name, note: "Open on GitHub", ...g, size: 3.4, look: "dot", colour: "#a9ccff", link: "https://github.com/" + g.name });
    return { path: [], title: "The GitHub universe", bodies, turn: TAU / 260, galaxy: true };
  }
  function system() {
    const n = projects.length, marks = [], bodies = projects.map((p, i) => { const r = .16 + .84 * Math.sqrt((i + .6) / n), year = p.first.slice(0, 4); if (i && projects[i - 1].first.slice(0, 4) !== year) marks.push({ r: .16 + .84 * Math.sqrt((i + .1) / n), year });
      return { id: p.name, name: p.name, note: [p.language, many(p.commits, "commit"), year].filter(Boolean).join(", "), ...spot(r, i * 2.39996), size: 3 + Math.sqrt(p.commits) * 1.35, full: 3 + Math.sqrt(p.commits) * 1.35, p, look: "star", colour: tint(p.language), to: [p.name] }; });
    return { path: ["me"], title: "My system", bodies, turn: TAU / 420, marks, first: projects[0].first.slice(0, 4), core: { size: 15, colour: "#ff9d4d", look: "star" } };
  }
  function folder(path) {
    const p = byName.get(path[0]); let t = p?.files; for (const f of path.slice(1)) t = t?.d?.[f]; if (!t) return null;
    const url = (kind, ...more) => `${HUB}/${p.name}/${kind}/HEAD/${[...path.slice(1), ...more].map(encodeURIComponent).join("/")}`, items = [];
    for (const [name, d] of Object.entries(t.d || {}).sort((a, b) => b[1].n - a[1].n)) items.push({ id: "d" + name, name, note: many(d.n, "file"), size: 6 + Math.min(13, Math.log2(d.n + 1) * 1.7), look: "planet", ring: !!d.d, colour: WORLD[hash(name) % WORLD.length], to: [...path, name] });
    for (const name of t.f || []) items.push({ id: "f" + name, name, note: "Open on GitHub", size: 3.4, look: "moon", colour: tint(KIND[name.split(".").pop().toLowerCase()]), link: url("blob", name) });
    const hidden = t.n - Object.values(t.d || {}).reduce((s, d) => s + d.n, 0) - (t.f || []).length; if (hidden > 0) items.push({ id: "more", name: `${hidden.toLocaleString("en")} more`, note: "See them on GitHub", size: 5, look: "moon", colour: PLAIN, link: url("tree") });
    const rings = []; let left = items.length; for (let room = 7; left > 0; room += 6) { rings.push(Math.min(room, left)); left -= room; } if (rings.length > 1 && rings.at(-1) < 4) { const last = rings.pop(); rings[rings.length - 1] += last; }
    const radii = rings.map((_, i) => rings.length === 1 ? .66 : .36 + .64 * i / (rings.length - 1)); let i = 0; rings.forEach((k, r) => { for (let j = 0; j < k; j++) Object.assign(items[i++], spot(radii[r], j / k * TAU + r * .5 + .35)); });
    const deep = path.length > 1; return { path, title: path.at(-1), project: p, tree: t, bodies: items, turn: TAU / 380, orbits: radii, url: deep ? url("tree") : `${HUB}/${p.name}`, core: deep ? { size: 22, colour: WORLD[hash(path.at(-1)) % WORLD.length], look: "planet", ring: !!t.d } : { size: 10 + Math.sqrt(p.commits) * 1.5, colour: tint(p.language), look: "star" } };
  }
  const made = new Map(), scene = path => { const key = path.join("/"); if (!made.has(key)) made.set(key, !path.length ? universe() : path[0] === "me" && path.length === 1 ? system() : folder(path)); return made.get(key); };
  const parent = path => path.length > 1 ? path.slice(0, -1) : path[0] === "me" ? [] : ["me"], chain = path => { const out = [path]; while (out[0].length) out.unshift(parent(out[0])); return out; }, same = (a, b) => a.join("/") === b.join("/");

  // ---- the galaxy, laid out like the one in the README: distance from the middle is the account number
  const arm = o => 5.2 * o ** .8, STAR = Array.from({ length: Math.round(sky.newest / 250000) }, (_, i, a) => { const n = sky.newest / 250000, o = Math.sqrt((i + .5) / n), r = (22 + 338 * o) / 360 + bell() * .02, t = i % 2 * Math.PI + arm(o) + (rnd() < .2 ? (rnd() - .5) * 3.2 : bell() * (.2 + .2 * (1 - o)) * 1.4); return { ...spot(r, t), s: .8 + rnd() ** 3 * 2.4, c: ["#ffd9ae", "#ffb066", "#fff6ea", "#bcd3ff"][Math.min(3, rnd() * (2.2 + 2 * o) | 0)], w: rnd() * 6 }; });
  const gas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }); { const g = gas.getContext("2d"), puff = (x, y, r, c, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, c + a); f.addColorStop(1, c + "00"); g.fillStyle = f; g.fillRect(0, 0, 512, 512); }; puff(256, 256, 250, "#8a86a8", "20"); for (const side of [0, 1]) for (let i = 1; i < 16; i++) { const o = i / 15, p = spot((22 + 338 * o) / 360 * 218, side * Math.PI + arm(o)); puff(256 + p.u, 256 + p.v, 22 + 34 * o, o < .5 ? "#ff9d4d" : "#5f8fe0", o < .5 ? "38" : "20"); } puff(256, 256, 74, "#ffb066", "60"); puff(256, 256, 30, "#fff2dd", "ff"); }
  const DUST = Array.from({ length: 240 }, () => ({ a: rnd() * TAU, l: rnd(), s: .5 + rnd() * 1.3 })); let deep = 0; // the far stars, which stream past on every flight

  // ---- drawing
  const glow = new Map(); function halo(c) { if (!glow.has(c)) { const g = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), x = g.getContext("2d"), f = x.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, "#fff"); f.addColorStop(.13, "#fff"); f.addColorStop(.2, c); f.addColorStop(.34, c + "66"); f.addColorStop(1, c + "00"); x.fillStyle = f; x.fillRect(0, 0, 128, 128); glow.set(c, g); } return glow.get(c); }
  function orb(x, y, r, b, sunx, suny) {
    if (r < .3) return; if (b.look === "star" || b.look === "me") { ctx.drawImage(halo(b.colour), x - r * 3.4, y - r * 3.4, r * 6.8, r * 6.8); return; }
    if (b.look === "dot") { ctx.fillStyle = b.colour; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); return; }
    const d = Math.hypot(sunx - x, suny - y) || 1, lx = d < 2 ? -.4 : (sunx - x) / d, ly = d < 2 ? -.5 : (suny - y) / d, ring = half => { ctx.strokeStyle = b.colour + "aa"; ctx.lineWidth = Math.max(1, r * .16); ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * .5, -.35, half, half + Math.PI); ctx.stroke(); };
    if (b.ring) ring(Math.PI); const g = ctx.createRadialGradient(x + lx * r * .55, y + ly * r * .55, r * .1, x + lx * r * .2, y + ly * r * .2, r * 1.25); g.addColorStop(0, "#fff"); g.addColorStop(.22, b.colour); g.addColorStop(1, "#0a0d14"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); if (b.ring) ring(0);
  }
  const lean = -.12, cl = Math.cos(lean), sl = Math.sin(lean); let clock = 0;
  function at(s, b) { const a = calm ? 0 : clock * s.turn, c = Math.cos(a), n = Math.sin(a), u = (b.u * c - b.v * n) * ax, v = (b.u * n + b.v * c) * ay; return s.galaxy ? [u * cl - v * sl, u * sl + v * cl] : [u, v]; } // px from the middle
  function paint(s, ox, oy, z, alpha, flying) { // middle of the scene at (ox, oy), z times its size
    if (alpha <= .003) return; ctx.save(); ctx.globalAlpha = alpha; const grow = Math.max(.02, z ** (flying ? .6 : 1));
    if (s.galaxy) {
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(lean); ctx.scale(ax * z / 218, ay * z / 218); ctx.rotate(calm ? 0 : clock * s.turn); ctx.drawImage(gas, -256, -256); ctx.restore();
      for (const d of STAR) { const [x, y] = at(s, d), px = ox + x * z, py = oy + y * z; if (px < -4 || py < -4 || px > W + 4 || py > H + 4) continue; ctx.globalAlpha = alpha * (.62 + .38 * Math.sin(clock * 1.3 + d.w)); ctx.fillStyle = d.c; const r = d.s * Math.min(1.8, .8 + z * .2); if (r < 1.5) ctx.fillRect(px - r / 2, py - r / 2, r, r); else { ctx.beginPath(); ctx.arc(px, py, r / 2, 0, TAU); ctx.fill(); } } ctx.globalAlpha = alpha;
    }
    ctx.lineWidth = 1; ctx.strokeStyle = "#ffffff1c"; for (const r of [...s.orbits || [], ...(s.marks || []).map(m => m.r)]) { ctx.beginPath(); ctx.ellipse(ox, oy, r * ax * z, r * ay * z, 0, 0, TAU); ctx.stroke(); }
    if (s.marks && !flying) { ctx.font = `13px ${getComputedStyle(document.body).fontFamily}`; ctx.textAlign = "center"; for (const m of s.marks) { const y = oy - m.r * ay; ctx.fillStyle = "#05070b"; ctx.fillRect(ox - 19, y - 9, 38, 18); ctx.fillStyle = "#a3adba"; ctx.fillText(m.year, ox, y + 5); } }
    if (s.core) orb(ox, oy, s.core.size * grow, s.core, ox, oy);
    for (const b of s.bodies) { if (b.size < .2) continue; const [x, y] = at(s, b), px = ox + x * z, py = oy + y * z; if (px < -200 || py < -200 || px > W + 200 || py > H + 200) continue; b.heat = (b.heat || 0) + ((!flying && b.id === over ? 1 : 0) - (b.heat || 0)) * (calm ? 1 : 1 - Math.exp(-12 * beat)); const hot = 1 + .22 * b.heat; orb(px, py, b.size * grow * hot, b, ox, oy); if (b.look === "me" && !flying && !calm) { const t = clock * .5 % 1; ctx.strokeStyle = b.colour; ctx.globalAlpha = alpha * (1 - t); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, py, 9 + t * 17, 0, TAU); ctx.stroke(); ctx.globalAlpha = alpha; } if (b.born > 0 && !flying) { ctx.strokeStyle = b.colour; ctx.globalAlpha = alpha * b.born; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 8 + (1 - b.born) * 34, 0, TAU); ctx.stroke(); ctx.globalAlpha = alpha; } }
    ctx.restore();
  }

  // ---- the flight between two levels
  let here = scene([]), trip = null, over = null, beat = .016, queue = [];
  const CLOSE = 16, ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, ramp = (e, a, b) => Math.max(0, Math.min(1, (e - a) / (b - a)));
  const doorway = (up, down) => up.bodies.find(b => b.to && same(b.to, down.path));
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; beat = dt; if (!over || trip) clock += dt; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#05070b"; ctx.fillRect(0, 0, W, H);
    if (trip) { trip.t += dt / trip.time; const e = ease(Math.min(1, trip.t)), into = trip.into ? e : 1 - e; deep += (into - trip.e) * .55; trip.e = into; }
    ctx.fillStyle = "#cfdcf2"; const far = Math.hypot(W, H) / 2; for (const d of DUST) { const l = ((d.l + deep) % 1 + 1) % 1, r = far * 12 ** (l - 1); ctx.globalAlpha = Math.min(.55, l * 1.6) * Math.min(1, (1 - l) * 12); ctx.fillRect(cx + Math.cos(d.a) * r, cy + Math.sin(d.a) * r, d.s, d.s); } ctx.globalAlpha = 1;
    if (trip) { const e = trip.e, z = CLOSE ** e, [bx, by] = at(trip.up, trip.door), f = 1 - (1 - e) / z; paint(trip.up, cx - z * f * bx, cy - z * f * by, z, 1 - ramp(e, .45, .85), true); paint(trip.down, cx + (1 - e) * bx, cy + (1 - e) * by, CLOSE ** (e - 1), ramp(e, .35, .8), true); if (trip.t >= 1) arrive(); }
    else { if (here.marks) age(dt); paint(here, cx, cy, 1, 1, false); place(); } guide(dt); requestAnimationFrame(frame);
  }
  function fly(next, time) { const into = next.path.length && same(parent(next.path), here.path), up = into ? here : next, down = into ? next : here, door = doorway(up, down); over = null; names.classList.add("away"); if (!door || calm) { here = next; arrive(); return; } trip = { up, down, door, into, next, t: 0, e: into ? 0 : 1, time }; }
  function arrive() { if (trip) here = trip.next; trip = null; if (!here.marks) today(); if (queue.length) { fly(queue.shift(), .75); return; } show(); }
  function go(path, focus = true) { const goal = scene(path); if (!goal) return go([]); if (!goal.marks) today(); wantFocus = focus; const a = chain(trip ? trip.next.path : here.path), b = chain(goal.path); let k = 0; while (k < a.length && k < b.length && same(a[k], b[k])) k++; const steps = [...a.slice(k - 1, -1).reverse(), ...b.slice(k)].map(scene); crumbs(goal); tell(goal); if (trip) { queue = steps; return; } if (!steps.length) return show(); queue = steps.slice(1); fly(steps[0], steps.length > 1 ? .9 : 1.5); }

  // ---- names: real links and buttons that ride along with what is drawn
  let live = [], tidy = 0, wantFocus = false; const ruler = document.createElement("canvas").getContext("2d");
  function show() {
    names.replaceChildren(); live = []; ruler.font = `13.5px ${getComputedStyle(document.body).fontFamily}`;
    for (const b of here.bodies) {
      const e = document.createElement(b.link ? "a" : b.to ? "button" : "div"); e.className = `body ${b.look === "moon" ? "file" : ""} ${b.first ? "me" : ""} ${b.to || b.link ? "" : "still"}`; if (b.link) { e.href = b.link; e.target = "_blank"; e.rel = "noopener"; } else if (b.to) { e.type = "button"; e.onclick = () => { location.hash = link(b.to); }; }
      e.style.setProperty("--r", Math.max(14, b.size + 7) + "px"); e.style.setProperty("--y", b.size + (b.first ? 14 : 6) + "px"); e.innerHTML = `<i></i><span>${esc(b.name)}${b.note ? `<small>${esc(b.note)}</small>` : ""}</span>`;
      e.onpointerenter = e.onfocus = () => { over = b.id; }; e.onpointerleave = e.onblur = () => { if (over === b.id) over = null; }; names.append(e); live.push({ b, e, w: ruler.measureText(b.name).width * (b.first ? 1.35 : 1) + 8 });
    }
    live.sort((p, q) => (q.b.first || 0) - (p.b.first || 0) || q.b.size - p.b.size); place(true); names.classList.remove("away"); if (wantFocus) $("title").focus({ preventScroll: true });
  }
  function place(now) { // names that would cover each other wait until there is room
    if (trip) return; const check = now || performance.now() > tidy, taken = []; if (check) tidy = performance.now() + 500;
    for (const l of live) { const gone = l.b.full && l.b.goal === 0; if (l.e.hidden !== !!gone) l.e.hidden = !!gone; if (gone) continue; const [x, y] = at(here, l.b), px = cx + x, py = cy + y; if (l.b.full) l.e.style.setProperty("--y", l.b.size + 6 + "px"); l.e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; if (!check) continue; const top = py + l.b.size + 5, nudge = Math.max(4 - (px - l.w / 2), 0) - Math.max(px + l.w / 2 - W + 4, 0), box = [px + nudge - l.w / 2, top, px + nudge + l.w / 2, top + 19], hit = o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1], quiet = taken.some(hit) || live.some(o => { if (o === l || o.b.goal === 0) return false; const [a, c] = at(here, o.b), r = o.b.size; return hit([cx + a - r, cy + c - r, cx + a + r, cy + c + r]); }) && !l.b.first; l.e.classList.toggle("quiet", quiet); l.e.style.setProperty("--x", nudge.toFixed(0) + "px"); if (!quiet) taken.push(box); }
  }

  // ---- words
  const link = path => "#" + path.map(encodeURIComponent).join("/");
  function crumbs(s) { const steps = chain(s.path); $("way").innerHTML = steps.map((p, i) => { const t = esc(scene(p).title), name = i === 0 ? "GitHub" : t; return i === steps.length - 1 ? `<b aria-current="page">${name}</b>` : `<button type="button" data-to="${link(p)}">${name}</button><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 2 5 5-5 5"/></svg>`; }).join(""); }
  $("way").onclick = e => { const to = e.target.dataset?.to; if (to) location.hash = to; };
  function tell(s) {
    const text = [], act = [], back = s.path.length ? `<button type="button" id="back">Back out</button>` : ""; let used = [], key = []; $("title").textContent = s.title; document.title = s.path.length ? `${s.title}, Kanha in the GitHub universe` : "Kanha in the GitHub universe";
    if (s.galaxy) { text.push(`One star for every 250,000 account numbers. The oldest are in the middle and the newest at the rim.`, `I'm number <b>${sky.number.toLocaleString("en")}</b>, opened on ${nice(sky.opened)}.`); act.push(`<button type="button" class="main" id="in">Fly to my system</button>`, `<button type="button" id="show">Show me around</button>`, `<a href="${HUB}/${sky.name}/issues/new?title=Add+my+star&body=Just+press+the+green+button.+Your+star+shows+up+on+my+profile+a+few+minutes+later." target="_blank" rel="noopener">Add your star</a>`); }
    else if (!s.project) { text.push(`Every star is one of my <b>${projects.length} projects</b>. The first ones are closest to me, and bigger stars had more commits, out of ${total}.`); const n = {}; for (const p of projects) if (p.language) n[p.language] = (n[p.language] || 0) + 1; key = Object.entries(n).sort((a, b) => b[1] - a[1]); act.push(`<button type="button" id="show">Show me around</button>`, `<a href="${HUB}?tab=repositories" target="_blank" rel="noopener">All on GitHub</a>`); }
    else if (s.path.length === 1) { const p = s.project; if (p.about) text.push(esc(p.about)); text.push(p.commits ? `<b>${many(p.commits, "commit")}</b> ${p.first === p.last ? `on ${nice(p.first)}` : `from ${nice(p.first)} to ${nice(p.last)}`}` : `Started ${nice(p.first)}. Nothing in it yet.`); if (p.files.n) text.push(`${many(p.files.n, "file")}. Planets are folders and moons are files. A ring means there are more folders inside.`); used = p.tools; act.push(`<a class="main" href="${s.url}" target="_blank" rel="noopener">Open on GitHub</a>`); if (/^https:\/\//.test(p.site)) act.push(`<a href="${esc(p.site)}" target="_blank" rel="noopener">Live site</a>`); }
    else { text.push(`A folder in ${esc(s.project.name)} with <b>${many(s.tree.n, "file")}</b>.`); act.push(`<a class="main" href="${s.url}" target="_blank" rel="noopener">Open on GitHub</a>`); }
    $("text").innerHTML = text.map(t => `<p>${t}</p>`).join(""); $("tools").innerHTML = used.map(t => `<li>${logos.has(t) ? `<img src="${logos.get(t)}" alt="">` : ""}${esc(t)}</li>`).join(""); $("key").innerHTML = key.map(([l, n]) => `<li><s style="background:${tint(l)}"></s>${esc(l)} ${n}</li>`).join(""); $("do").innerHTML = act.join("") + back; $("info").scrollTop = 0;
    document.body.classList.toggle("system", !!s.marks); $("time").hidden = !s.marks; if (s.marks) { bars(); clockface(); }
    if ($("show")) $("show").onclick = () => begin();
    $("hint").textContent = s.galaxy ? "Click my star to go in" : s.project ? "Click a planet to go in, a moon to open the file" : "Click a star to go in"; label(s.project);
    if ($("back")) $("back").onclick = out; if ($("in")) $("in").onclick = () => { location.hash = "#me"; };
  }
  const out = () => { if (here.path.length && !trip) location.hash = link(parent(here.path)); };

  // ---- the project menu: type to narrow it down, arrows and Enter to choose
  const jump = $("jump"), menu = $("menu"), find = $("find"), list = $("list"); let current = null, mark = -1, shown = [];
  function label(p) { current = p?.name || null; jump.innerHTML = (p ? `<s style="background:${tint(p.language)}"></s><span>${esc(p.name)}</span>` : "<span>Jump to a project</span>") + jump.querySelector("svg").outerHTML; }
  const rows = [...projects].sort((a, b) => a.name.localeCompare(b.name)).map((p, i) => { const li = document.createElement("li"); li.id = "p" + i; li.role = "option"; li.innerHTML = `<s style="background:${tint(p.language)}"></s><span>${esc(p.name)}</span><small>${p.commits ? many(p.commits, "commit") : "empty"}</small>`; li.onclick = () => choose(p.name); li.onpointermove = () => { const k = shown.findIndex(r => r.li === li); if (k !== mark) point(k, false); }; return { p, li, text: `${p.name} ${p.name.replace(/[-_]+/g, " ")} ${p.language}`.toLowerCase() }; });
  function point(k, scroll = true) { shown[mark]?.li.classList.remove("on"); for (const r of rows) r.li.setAttribute("aria-selected", "false"); mark = k; const r = shown[k]; if (!r) { find.removeAttribute("aria-activedescendant"); return; } r.li.classList.add("on"); r.li.setAttribute("aria-selected", "true"); find.setAttribute("aria-activedescendant", r.li.id); if (scroll) r.li.scrollIntoView({ block: "nearest" }); }
  function narrow() { const words = find.value.toLowerCase().split(/\s+/).filter(Boolean); for (const r of rows) r.li.classList.remove("on"); shown = rows.filter(r => words.every(w => r.text.includes(w))); list.replaceChildren(...shown.map(r => r.li)); list.hidden = !shown.length; $("none").hidden = !!shown.length; mark = -1; list.scrollTop = 0; point(shown.length ? Math.max(0, words.length ? 0 : shown.findIndex(r => r.p.name === current)) : -1); }
  function open(yes, back = true) { if (menu.hidden !== yes) return; menu.hidden = !yes; jump.setAttribute("aria-expanded", yes); if (yes) { find.value = ""; for (const r of rows) r.li.toggleAttribute("aria-current", r.p.name === current); find.focus(); narrow(); } else if (back) jump.focus(); }
  function choose(name) { open(false, false); if (name === here.path[0] && here.path.length === 1 && !trip) jump.focus(); else location.hash = link([name]); }
  jump.onclick = () => open(menu.hidden); find.oninput = narrow; addEventListener("pointerdown", e => { if (!$("pick").contains(e.target)) open(false, false); }); $("pick").addEventListener("focusout", e => { if (e.relatedTarget && !$("pick").contains(e.relatedTarget)) open(false, false); }); list.onpointerdown = e => { if (e.pointerType === "mouse" && e.target !== list) e.preventDefault(); };
  jump.onkeydown = e => { if (e.key === "ArrowDown" && menu.hidden) { e.preventDefault(); open(true); } };
  $("pick").addEventListener("keydown", e => { if (menu.hidden) return; const n = shown.length, to = { ArrowDown: mark + 1, ArrowUp: mark - 1, PageDown: Math.min(n - 1, mark + 8), PageUp: Math.max(0, mark - 8) }[e.key]; if (e.key === "Escape") { e.stopPropagation(); open(false); } else if (e.target !== find) return; else if (to !== undefined) { e.preventDefault(); if (n) point((to + n) % n); } else if (e.key === "Enter" && shown[mark]) { e.preventDefault(); choose(shown[mark].p.name); } });

  addEventListener("keydown", e => { if (e.key === "Escape") out(); });
  let push = 0, rest = 0; addEventListener("wheel", e => { if (e.target.closest?.("#info, #pick") || trip || performance.now() < rest) return; push = Math.sign(push) === Math.sign(e.deltaY) ? push + e.deltaY : e.deltaY; if (Math.abs(push) < 100) return; const b = here.bodies.find(b => b.id === over); if (push > 0) out(); else if (b?.to) location.hash = link(b.to); else if (here.galaxy) location.hash = "#me"; push = 0; rest = performance.now() + 700; }, { passive: true });
  const read = () => { try { return location.hash.slice(1).split("/").filter(Boolean).map(decodeURIComponent); } catch { return []; } }; addEventListener("hashchange", () => { const p = read(); if (p[0] === "tour") return begin(); if (tour && !same(p, [stops[tour.i]])) finish(false); go(p); });

  // ---- the time slider: every star starts on its first day and grows with each commit
  const DAY = 864e5, day = d => Date.parse(d + "T00:00Z") / DAY, start = day(projects[0].first) - 1, end = Math.max(...projects.map(p => day(p.last || p.first)), Math.floor(Date.now() / DAY)), slide = $("slide"), PLAY = '<svg viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5v11l9-5.5z"/></svg>', PAUSE = '<svg viewBox="0 0 14 14" fill="currentColor"><path d="M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z"/></svg>';
  for (const p of projects) { p.born = day(p.first); p.steps = p.days.map(([d, n]) => [day(d), n]); } let when = end, playing = false; slide.max = end - start; slide.value = slide.max; $("play").innerHTML = PLAY;
  const by = (p, t) => p.steps.reduce((s, [d, n]) => d <= t ? s + n : s, 0), stars = scene(["me"]).bodies;
  function set(t, now = false) { when = Math.max(start, Math.min(end, t)); for (const b of stars) { const goal = b.p.born <= when ? 3 + Math.sqrt(by(b.p, when)) * 1.35 : 0; if (goal && b.goal === 0 && !now && !calm) b.born = 1; b.goal = goal; if (now || calm) { b.size = goal; b.born = 0; } } slide.value = when - start; tidy = 0; clockface(); }
  function age(dt) { if (playing) { set(when + dt * (end - start) / 22); if (when >= end) run(false); } for (const b of stars) { if (b.goal !== undefined) b.size += (b.goal - b.size) * (1 - Math.exp(-9 * dt)); if (b.born > 0) b.born = Math.max(0, b.born - dt * 1.3); if (b.goal === 0 && b.size < .2) b.size = 0; } }
  function run(yes) { playing = yes; $("play").innerHTML = yes ? PAUSE : PLAY; $("play").setAttribute("aria-label", yes ? "Pause" : when >= end ? "Play from the start" : "Play"); if (yes && when >= end) set(start, true); }
  function today() { run(false); set(end, true); $("play").setAttribute("aria-label", "Play from the start"); }
  function clockface() { const n = projects.filter(p => p.born <= when), c = n.reduce((s, p) => s + by(p, when), 0), date = new Date(Math.floor(when) * DAY).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }), text = `${many(n.length, "project")}, ${many(c, "commit")}`; $("when").children[0].textContent = when >= end ? "Today" : date; $("when").children[1].textContent = text; slide.setAttribute("aria-valuetext", `${when >= end ? "Today" : date}, ${text}`); slide.style.setProperty("--at", `calc(8px + (100% - 16px) * ${(when - start) / (end - start)})`); }
  function bars() { const c = $("bars"), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * dpr; c.height = h * dpr; const x = c.getContext("2d"), n = Math.max(20, Math.floor(w / 6)), sum = Array(n).fill(0); for (const p of projects) for (const [d, k] of p.steps) sum[Math.min(n - 1, Math.floor((d - start) / (end - start) * n))] += k; const top = Math.sqrt(Math.max(...sum)); x.scale(dpr, dpr); x.fillStyle = "#a3adba66"; sum.forEach((k, i) => { if (k) { const t = Math.max(2, Math.sqrt(k) / top * h); x.fillRect(i * w / n, h - t, w / n - 2, t); } }); }
  slide.oninput = () => { run(false); set(start + +slide.value); }; $("play").onclick = () => run(!playing);

  // ---- the tour: five projects, one after another, until someone takes over
  const stops = sky.tour, STAY = 9; let tour = null;
  function begin() { today(); tour = { i: 0, t: 0, held: calm }; $("stops").innerHTML = stops.map(() => "<i></i>").join(""); $("tour").hidden = false; visit(0); }
  function visit(i) { if (i >= stops.length) return finish(true); tour.i = Math.max(0, i); tour.t = 0; badge(); if (same(read(), [stops[tour.i]])) go(read()); else location.hash = link([stops[tour.i]]); }
  function badge() { $("count").textContent = `Stop ${tour.i + 1} of ${stops.length}`; $("prev").disabled = !tour.i; $("next").setAttribute("aria-label", tour.i === stops.length - 1 ? "Finish the tour" : "Next stop"); $("hold").innerHTML = tour.held ? PLAY : PAUSE; $("hold").setAttribute("aria-label", tour.held ? "Carry on with the tour" : "Pause the tour"); [...$("stops").children].forEach((e, k) => e.style.setProperty("--p", k < tour.i ? 1 : k === tour.i ? Math.min(1, tour.t / STAY) : 0)); }
  function finish(home) { tour = null; $("tour").hidden = true; if (home) location.hash = "#me"; }
  function guide(dt) { if (!tour || tour.held || trip || !same(here.path, [stops[tour.i]]) || over) return; tour.t += dt; $("stops").children[tour.i].style.setProperty("--p", Math.min(1, tour.t / STAY)); if (tour.t >= STAY) visit(tour.i + 1); }
  $("prev").onclick = () => visit(tour.i - 1); $("next").onclick = () => visit(tour.i + 1); $("hold").onclick = () => { tour.held = !tour.held; badge(); }; $("end").onclick = () => { finish(false); $("title").focus({ preventScroll: true }); };

  let last = performance.now(); crumbs(here); tell(here); show(); requestAnimationFrame(frame); if (read()[0] === "tour") setTimeout(begin, calm ? 0 : 900); else if (read().length) setTimeout(() => go(read(), false), calm ? 0 : 700);
  window.space = { go, get where() { return here.path.join("/"); }, get flying() { return !!trip; }, get touring() { return tour && { ...tour }; }, set, projects };
})().catch(e => { console.error(e); document.getElementById("title").textContent = "This page could not load"; document.getElementById("text").innerHTML = "<p>Try refreshing it.</p>"; });
