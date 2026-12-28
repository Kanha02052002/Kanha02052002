// The stack in orbit round the black hole. Each tool is a real button moved about in 3D; hole.js says where it is seen.
"use strict";
(async () => {
  const $ = id => document.getElementById(id), sky = $("sky"), info = $("info"), find = $("find"), veil = $("veil"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const add = (tag, props, where) => where.appendChild(Object.assign(document.createElement(tag), props));
  const tools = await (await fetch("stack.json")).json(), RADII = [18, 24, 29.5, 35], size = [1.15, 1, .9, .8];
  for (const ring of RADII.keys()) { const on = tools.filter(t => t.ring === ring); on.forEach((t, i) => { t.a = i / on.length * 2 * Math.PI + ring * .7; t.rate = 2 * Math.PI / 60 * Math.pow(RADII[0] / RADII[ring], 1.5); }); } // Kepler: farther is slower
  for (const t of tools) {
    t.x = t.y = 0; t.pull = 0; t.show = calm ? 1 : 0; t.gone = 0; t.out = calm ? 1 : .3; t.wait = .4 + t.ring * .35; // they spiral out of the disk at the start, inner orbits first
    // pull: how far a hand has it off its orbit, 1 is all the way
    t.el = add("button", { className: "tool", type: "button" }, sky); t.el.setAttribute("aria-label", t.name);
    if (t.logo) add("img", { src: t.logo, alt: "", draggable: false }, t.el); else add("b", { textContent: t.name.slice(0, 2) }, t.el);
    add("span", { textContent: t.name }, t.el); add("option", { value: t.name }, $("names"));
  }

  await window.holeReady?.catch(e => console.error(e)); document.body.classList.remove("waiting");

  // ---- the view
  let scene = "orbit", clock = 0, from = null, home, squeeze = 1; const W = () => innerWidth, H = () => innerHeight, smooth = t => t * t * (3 - 2 * t);
  function fit() {
    const wide = W() / H(); squeeze = Math.max(.42, Math.min(1, wide * .8)); home = wide > 1 ? { up: .4, mid: [.04, .16] } : { up: .95, mid: [0, .1] };
    if (scene === "orbit" && window.hole) { hole.cam.mid = [...home.mid]; hole.cam.up = home.up; }
  }
  if (window.hole) hole.cam.far = hole.cam.want = 60; fit(); addEventListener("resize", fit);
  let waves = []; // seconds since each thing went in. A swallowed thing sends a ripple out through the orbits, inner ones first
  const shake = ring => { let s = 0; for (const w of waves) { const t = w - .15 - ring * .22; if (t > 0) s += .085 * Math.sin(t * 9) * Math.exp(-t * 2.2); } return Math.max(-.12, Math.min(.12, s)); };
  const mouth = () => { if (!window.hole) return null; const [x, y, r] = hole.where(); return { x, y, r, reach: Math.max(44, r * 2.2) }; };
  const seen = (t, back = 0) => { const a = t.a - back, r = RADII[t.ring] * squeeze * t.out * (1 + shake(t.ring)), x = r * Math.cos(a), z = r * Math.sin(a), y = r * .05 * Math.sin(a + t.ring * 2); // each orbit leans a little its own way
    return window.hole ? hole.place(x, y, z) : [W() / 2 + x * H() / 80, H() * .42 + z * H() / 190, 1 + z / 90]; };

  // ---- what is picked
  let over = null, picked = null, group = "", word = "";
  function show(t) {
    info.replaceChildren();
    if (!t) { const some = group && tools.filter(x => x.group === group); add("h2", { textContent: word || group || "My stack, in orbit" }, info); add("p", { textContent: some ? some.map(x => x.name).join(", ") : "Closer in means more of my repos use it. Click a tool to see where, or drag it into the hole." }, info); return; }
    add("h2", { textContent: t.name }, info); add("p", { textContent: t.repos.length ? `${t.group}. In ${t.repos.length} public ${t.repos.length === 1 ? "repo" : "repos"}` : `${t.group}. I use it, but not in public code` }, info); if (t !== picked) return;
    const list = add("ul", {}, info); for (const r of t.repos) add("a", { href: "https://github.com/Kanha02052002/" + encodeURIComponent(r), textContent: r }, add("li", {}, list));
    if (window.hole) add("button", { className: "do", textContent: "Drop it in the hole", onclick: () => { pick(null); swallow(t); } }, info);
  }
  function pick(t) { picked = t; over = null; if (t) { word = ""; find.value = ""; group = ""; mark(); } for (const x of tools) { x.el.classList.toggle("on", x === t); x.el.setAttribute("aria-pressed", x === t); } show(t); }
  const mark = () => { for (const b of $("groups").children) b.setAttribute("aria-pressed", b.textContent === group); };
  for (const g of new Set(tools.map(t => t.group))) add("button", { type: "button", textContent: g, onclick: () => { const was = group; pick(null); group = was === g ? "" : g; word = ""; mark(); show(null); } }, $("groups"));
  mark(); show(null);
  find.addEventListener("input", () => { const hit = tools.find(t => t.name.toLowerCase() === find.value.trim().toLowerCase()); if (hit) pick(hit); });
  find.addEventListener("keydown", e => { const q = find.value.trim().toLowerCase(), hit = e.key === "Enter" && q && tools.find(t => t.name.toLowerCase().includes(q)); if (hit) pick(hit); });

  // ---- hands: a logo moves the logo, empty sky turns the view
  const fingers = new Map(); let hold = null, moved = 0, pinch = 0;
  sky.addEventListener("pointerdown", e => {
    if (scene !== "orbit" || e.button) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { hold = null; return; }
    moved = 0; const el = e.target.closest(".tool"); hold = el ? tools.find(t => t.el === el && !t.fall && !t.gone) : null; sky.setPointerCapture(e.pointerId); sky.classList.add("drag");
  });
  sky.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId); if (!was || scene !== "orbit") return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; moved += Math.abs(dx) + Math.abs(dy); fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) { const [p, q] = [...fingers.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) window.hole?.near(pinch / d); pinch = d; }
    else if (hold) { if (moved > 5) { hold.pull = 1; hold.x = e.clientX; hold.y = e.clientY; } }
    else window.hole?.turn(dx, dy);
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return; pinch = 0; if (fingers.size) return; sky.classList.remove("drag"); const t = hold, m = mouth(); hold = null;
    if (moved <= 5) { if (e.type === "pointerup") pick(t === picked ? null : t || null); } else if (t && m && Math.hypot(e.clientX - m.x, e.clientY - m.y) < m.reach) { if (picked === t) pick(null); swallow(t); }
  };
  sky.addEventListener("pointerup", lift); sky.addEventListener("pointercancel", lift);
  sky.addEventListener("click", e => { if (e.detail === 0) { const t = tools.find(t => t.el === e.target.closest(".tool")); if (t) pick(t === picked ? null : t); } }); // from the keyboard
  const look = t => { if (hold || over === t) return; over = t; show(over || picked); };
  sky.addEventListener("pointerover", e => { if (e.pointerType !== "touch") look(tools.find(t => t.el === e.target.closest(".tool")) || null); }); sky.addEventListener("pointerleave", () => look(null));
  sky.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) look(tools.find(t => t.el === e.target) || null); }); sky.addEventListener("focusout", () => look(null));
  sky.addEventListener("wheel", e => { e.preventDefault(); if (scene === "orbit") window.hole?.near(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .002)); }, { passive: false });
  addEventListener("keydown", e => {
    if (e.key === "Escape") return pick(null); if (e.target === find || scene !== "orbit") return;
    const k = { ArrowLeft: [-.6, 0], ArrowRight: [.6, 0], ArrowUp: [0, .6], ArrowDown: [0, -.6] }[e.key]; if (k) window.hole?.push(...k); else if (e.key === "+" || e.key === "=") window.hole?.near(.88); else if (e.key === "-") window.hole?.near(1.14);
  });

  // ---- into the hole
  function swallow(t) {
    const m = mouth(), p = seen(t); if (!m || t.fall || t.gone) return; const x = t.pull ? t.x : p ? p[0] : m.x, y = t.pull ? t.y : p ? p[1] : H(), d = Math.hypot(x - m.x, y - m.y);
    t.fall = { t: 0, a: Math.atan2(y - m.y, x - m.x), d: Math.max(20, d), time: calm ? .3 : .9 + d / 700, torn: false };
  }
  function tumble(t, dt, m) { // slow at first, then round and in, stretched along the way
    const f = t.fall; f.t += dt / f.time; const k = Math.min(1, f.t), d = f.d * (1 - k * k * k) + m.r * .5 * k, a = f.a - 5.2 * k * k * k, x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d * (.4 + .6 * (1 - k));
    if (!f.torn && d < m.r * 3.4) { f.torn = true; hole.burst(x, y, 8000); } t.show = f.torn ? Math.max(0, t.show - dt * 4) : 1;
    if (k === 1) { t.fall = null; t.pull = 0; t.show = 0; t.gone = 2.6; waves.push(0); if (scene === "orbit" && !picked) { word = `${t.name} fell in. It'll be back.`; show(over); } }
    return `translate(${x}px,${y}px) rotate(${a + Math.PI / 2 * k}rad) scale(${1 + 1.8 * k * k},${1 - .75 * k})`;
  }

  // ---- falling through yourself
  function fallIn() {
    if (scene !== "orbit") return; pick(null); if (!window.hole || calm) return through(); scene = "falling"; clock = 0; hold = null; from = { mid: [...hole.cam.mid], far: hole.cam.far, up: hole.cam.up }; hole.falling = true;
    [...tools].sort(() => Math.random() - .5).slice(0, 14).forEach((t, i) => setTimeout(() => { if (scene === "falling") swallow(t); }, i * 60));
  }
  function through() {
    scene = "through"; veil.classList.add("shut");
    setTimeout(() => { for (const t of tools) { t.fall = null; t.gone = 0; t.pull = 0; if (!calm) { t.out = .3; t.show = 0; t.wait = 1 + t.ring * .25; } } veil.classList.remove("shut"); word = "You came out the other side"; show(null); clock = 0; if (window.hole && !calm) { hole.cam.a += 2.4; scene = "rising"; } else scene = "orbit"; }, 650);
  }
  function travel(dt) {
    clock += dt; const cam = window.hole?.cam;
    if (scene === "falling") { const t = Math.min(1, clock / 3), k = t * t * t; cam.mid = from.mid.map(v => v * (1 - smooth(Math.min(1, t * 1.5)))); cam.far = cam.want = from.far * Math.pow(2.3 / from.far, k); cam.up = from.up + (.05 - from.up) * smooth(t); cam.a += dt * k * 1.2; if (t === 1) through(); }
    else if (scene === "rising") { const t = Math.min(1, clock / 2.2), k = 1 - Math.pow(1 - t, 3); cam.mid = home.mid.map(v => v * smooth(t)); cam.far = cam.want = 2.6 * Math.pow(60 / 2.6, k); cam.up = .05 + (home.up - .05) * k; if (t === 1) { scene = "orbit"; hole.falling = false; } }
  }
  $("fall").onclick = fallIn; $("star").onclick = () => window.hole?.star();

  // ---- light: comet tails, ripples and the rush of falling in
  const fx = $("fx"), ctx = fx.getContext("2d"), rush = Array.from({ length: 170 }, () => [Math.random() * 6.283, Math.random(), .5 + Math.random()]);
  function light(dt, all) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(W() * dpr), h = Math.round(H() * dpr); if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W(), H()); waves = waves.map(x => x + dt).filter(x => x < 3); if (calm) return; ctx.lineCap = "round"; ctx.globalCompositeOperation = "lighter"; const m = mouth();
    for (const t of tools) {
      if (t.fall || t.gone > 0 || t.pull > .05 || t.show <= 0 || !all) continue; const on = t === picked || t === over, dim = (picked && !on) || (group && t.group !== group) ? .15 : 1, n = on ? 60 : 9, long = on ? 6.283 : .3 + (1 - t.out) * 1.2; // the one you point at shows its whole orbit
      let p = seen(t); for (let i = 1; i <= n && p; i++) { const q = seen(t, i / n * long); if (!q) break; ctx.globalAlpha = (on ? .55 : .5 * (1 - i / n) ** 1.5) * dim * t.show * all; ctx.strokeStyle = on ? "#ff9d4d" : "#ffc48a"; ctx.lineWidth = on ? 1.5 : 5 * (1 - i / n) * Math.min(1.4, p[2]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); p = q; }
    }
    if (m && scene === "orbit") for (const x of waves) { const r = m.r + x * 420; ctx.globalAlpha = .5 * Math.exp(-x * 2); ctx.strokeStyle = "#ffd9b0"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(m.x, m.y, r, r * .45, 0, 0, 7); ctx.stroke(); }
    const speed = scene === "falling" ? Math.min(1, clock / 3) ** 2 : scene === "rising" ? Math.max(0, 1 - clock / 1.2) ** 2 : 0;
    if (speed > .01 && m) { const far = Math.hypot(W(), H()) * .6; ctx.strokeStyle = "#dfe8ff"; for (const s of rush) { s[1] = (s[1] + dt * speed * s[2] * (scene === "rising" ? 1.4 : 1.1)) % 1; const a = s[1] ** 2 * far + m.r, b = a + far * .32 * speed * s[1]; ctx.globalAlpha = speed * s[1] * .8; ctx.lineWidth = .6 + s[1] * 1.6; ctx.beginPath(); ctx.moveTo(m.x + Math.cos(s[0]) * a, m.y + Math.sin(s[0]) * a); ctx.lineTo(m.x + Math.cos(s[0]) * b, m.y + Math.sin(s[0]) * b); ctx.stroke(); } }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  // ---- one clock for everything
  let flow = 1;
  function tick(dt) {
    travel(dt); if (window.hole) { hole.step(Math.min(dt, .04)); hole.render(); }
    flow += ((calm ? 0 : over || hold || picked ? .06 : 1) - flow) * (1 - Math.exp(-6 * dt)); // the orbits all but stop while you point at something
    const m = mouth(), all = scene === "orbit" ? 1 : scene === "rising" ? smooth(Math.max(0, clock / 2.2 * 1.8 - .8)) : scene === "falling" ? Math.max(0, 1 - clock * .7) : 0;
    light(dt, all);
    for (const t of tools) {
      if (t.wait > 0) t.wait -= dt; else t.out += (1 - t.out) * (1 - Math.exp(-2.2 * dt));
      t.a += (t.rate * flow + (1 - t.out) * 2.4) * dt; const s = t.el.style;
      if (t.fall && m) { s.transform = tumble(t, dt, m); s.opacity = t.show; s.zIndex = 1500; t.el.lastChild.style.opacity = 0; continue; }
      if (t.gone > 0) { t.gone -= dt; s.opacity = 0; s.pointerEvents = "none"; if (t.gone <= 0 && word) { word = ""; if (!picked) show(over); } continue; }
      const p = seen(t); if (!p) { s.opacity = 0; s.pointerEvents = "none"; continue; }
      if (t.wait <= 0) t.show = Math.min(1, t.show + dt * 1.2); if (t !== hold) t.pull *= Math.exp(-5 * dt); if (t.pull < .002) t.pull = 0; const e = t.pull, x = p[0] + (t.x - p[0]) * e, y = p[1] + (t.y - p[1]) * e;
      const near = Math.max(.62, Math.min(1.5, Math.pow(p[2], .75))), big = size[t.ring] * near * Math.max(.72, Math.min(1.1, Math.min(W(), H() * 1.3) / 950)), on = t === picked || t === over || t === hold, off = (picked && !on) || (group && t.group !== group);
      s.transform = `translate(${x}px,${y}px) scale(${big * (1 + .15 * (t.lift = (t.lift || 0) + ((on ? 1 : 0) - (t.lift || 0)) * (calm ? 1 : 1 - Math.exp(-14 * dt))))})`; s.zIndex = on ? 1400 : Math.round(p[2] * 400); s.pointerEvents = all === 1 ? "" : "none"; s.opacity = t.show * all * (off ? .22 : Math.min(1, .45 + .55 * near)); t.el.lastChild.style.opacity = on || near > .8 ? 1 : 0;
    }
  }
  let last = performance.now();
  function loop(now) { const gone = now - last; last = now; tick(Math.min(.1, Math.max(0, gone) / 1000)); window.hole?.pace(gone); if (!window.stepping) requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  window.world = { tick, tools, swallow, fallIn, get scene() { return scene; } };
})().catch(e => { console.error(e); document.getElementById("info").textContent = "The stack could not load. Try refreshing the page."; });
