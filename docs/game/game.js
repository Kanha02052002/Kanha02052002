// The commit game. Each block is a real day from commits.json; the more commits that day, the more hits it takes.
"use strict";
(async () => {
  const $ = id => document.getElementById(id), canvas = $("c"), ctx = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dates = await (await fetch("commits.json")).json(), all = Object.entries(dates), TOTAL = all.reduce((s, d) => s + d[1], 0), [bestDay, BEST] = all.reduce((a, b) => b[1] > a[1] ? b : a);
  const day = d => new Date(d + "T00:00:00Z"), nice = d => day(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const years = [...new Set(all.map(d => d[0].slice(0, 4)))], SHADE = ["#7a4720", "#b5652b", "#ee8a3c", "#ffd3a3"], level = n => n === 1 ? 0 : n < 4 ? 1 : n < 10 ? 2 : 3, rand = (a, b) => a + Math.random() * (b - a);

  // ---- the field is always 720 wide inside; its height follows the window
  const W = 720; let H = 600, k = 1, left = 0;
  function fit() { const dpr = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; H = Math.max(500, Math.min(1300, W * innerHeight / innerWidth)); k = Math.min(innerWidth / W, innerHeight / H); left = (innerWidth - W * k) / 2; ctx.setTransform(k * dpr, 0, 0, k * dpr, left * dpr, 0); }
  addEventListener("resize", () => { fit(); if (ship) ship.y = H - 46; });

  let mode = "title", ship, foes = [], boss = null, shots = [], bombs = [], bits = [], words = [], gifts = [], wave = 0, score = 0, time = 0, lives = 3, shake = 0, slide = 1, kills = 0, banner = null, wait = 0, keys = {}, aim = null;
  const stars = Array.from({ length: 110 }, () => ({ x: rand(-600, W + 600), y: rand(0, 1300), z: rand(.2, 1) }));
  fit(); ship = { x: W / 2, y: H - 46, v: 0, cool: 0, safe: 0, fork: 0, shield: false };

  // ---- waves: one per year, then the biggest day of all
  function start(i) {
    wave = i; foes = []; shots = []; bombs = []; gifts = []; boss = null; slide = 1;
    if (i === years.length) { boss = { x: W / 2, y: -80, hp: BEST, t: 0, size: 104, hot: 0, cool: 2 }; banner = { text: nice(bestDay), small: `${BEST} commits in one day`, t: 2.6 }; return; }
    const mine = all.filter(d => d[0].startsWith(years[i]) && d[0] !== bestDay), week = d => Math.floor((day(d).getTime() / 864e5 + 4) / 7), weeks = [...new Set(mine.map(d => week(d[0])))].sort((a, b) => a - b); // weeks start on Sunday
    const gap = Math.min(40, (W - 150) / weeks.length), size = Math.min(26, gap - 3);
    for (const [d, n] of mine) { const x = W / 2 + (weeks.indexOf(week(d)) - (weeks.length - 1) / 2) * gap, y = 74 + day(d).getUTCDay() * 29; foes.push({ x, y, home: y, from: -rand(60, 300), size, n, d, hp: level(n) + 1, hot: 0, late: Math.random() * .5 }); }
    banner = { text: years[i], small: `${mine.reduce((s, d) => s + d[1], 0)} commits`, t: 2 }; wait = 1.4;
  }

  // ---- sound, off until asked for
  let audio = null, loud = false;
  function beep(from, to, long, type = "square", vol = .05) { if (!loud || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long); }
  function sound() { loud = !loud; if (loud) { audio ??= new AudioContext(); audio.resume(); } $("mute").textContent = loud ? "Sound on" : "Sound off"; }
  $("mute").onclick = e => { sound(); e.currentTarget.blur(); };

  // ---- the card
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, stored = () => { try { return JSON.parse(localStorage.getItem("commit-game")) || {}; } catch { return {}; } };
  function card(title, text, button) { $("title").textContent = title; $("text").textContent = text; $("go").textContent = button; $("card").hidden = false; $("go").focus({ preventScroll: true }); }
  function finish(won) {
    mode = won ? "won" : "lost"; aim = null; const old = stored(), best = { score: Math.max(score, old.score || 0), time: won ? Math.min(time, old.time || 1e9) : old.time }; try { localStorage.setItem("commit-game", JSON.stringify(best)); } catch { }
    setTimeout(() => card(won ? "All cleared" : "Merge conflict", won ? `All ${TOTAL} commits in ${clock(time)}.${best.time < time ? ` Your best is ${clock(best.time)}.` : " That's your best time."}` : `You cleared ${score} of ${TOTAL} commits.${best.score > score ? ` Your best is ${best.score}.` : ""}`, "Play again"), won ? 1500 : 900);
  }
  function play() { if (mode === "pause") { mode = "play"; } else { score = time = kills = 0; lives = 3; bits = []; words = []; Object.assign(ship, { x: W / 2, y: H - 46, v: 0, cool: 0, safe: 1.5, fork: 0, shield: false }); mode = "play"; start(0); } $("card").hidden = true; $("go").blur(); hud(); }
  function pause() { if (mode !== "play") return; mode = "pause"; keys = {}; aim = null; card("Paused", `${score} of ${TOTAL} commits cleared.`, "Carry on"); }
  $("go").onclick = play; addEventListener("blur", pause); document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  function hud() { for (const id of ["score", "of", "lives"]) $(id).style.visibility = mode === "title" ? "hidden" : ""; $("score").textContent = score; $("of").textContent = `of ${TOTAL} commits`; $("lives").innerHTML = '<svg viewBox="0 0 14 16" fill="currentColor" aria-hidden="true"><path d="M7 0 9.5 7 14 12.5 9 12 7 16 5 12 0 12.5 4.5 7z"/></svg>'.repeat(Math.max(0, lives)); $("lives").setAttribute("aria-label", `${lives} ships left`); }

  // ---- hands
  addEventListener("keydown", e => { if (e.repeat && e.code !== "Space") return; if (e.code === "KeyP" || e.code === "Escape") return mode === "pause" ? play() : pause(); if (e.code === "KeyM") return sound(); if (mode !== "play") return; keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
  addEventListener("keyup", e => { keys[e.code] = false; });
  const point = e => { if (mode === "play" && (e.pointerType === "touch" || e.buttons)) aim = Math.max(20, Math.min(W - 20, (e.clientX - left) / k)); };
  canvas.addEventListener("pointerdown", point); canvas.addEventListener("pointermove", point); for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { aim = null; });

  // ---- things that happen
  function burst(x, y, colour, many, fast = 150) { if (calm) many /= 3; for (let i = 0; i < many; i++) { const a = rand(0, 6.283), v = rand(.2, 1) * fast; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rand(.3, .8), colour, r: rand(1, 3) }); } }
  function gone(f) {
    score += f.n; kills++; hud(); burst(f.x, f.y, SHADE[level(f.n)], 10 + f.n, 110 + f.n * 6); words.push({ x: f.x, y: f.y, t: 1.1, text: `+${f.n}`, small: f.n > 6 ? nice(f.d) : "" }); shake = Math.min(10, shake + 1 + f.n / 4); beep(420, 90, .16, "square", .04);
    if (kills % 9 === 0) gifts.push({ x: f.x, y: f.y, kind: ["Fork", "Stash", "Revert"][(kills / 9 - 1) % 3] });
  }
  function hurt() {
    if (ship.safe > 0 || mode !== "play") return; if (ship.shield) { ship.shield = false; ship.safe = 1; burst(ship.x, ship.y, "#79b0ff", 24); beep(300, 600, .2, "sine"); return; }
    lives--; hud(); ship.safe = 2; ship.fork = 0; shake = 14; burst(ship.x, ship.y, "#ffd3a3", 44, 260); beep(200, 40, .5, "sawtooth", .07); bombs = []; if (lives <= 0) finish(false);
  }
  const GIFT = { Fork: "three shots at once", Stash: "blocks one hit", Revert: "pushes them back" };
  function take(g) { if (g.kind === "Fork") ship.fork = 9; else if (g.kind === "Stash") ship.shield = true; else for (const f of foes) f.home = Math.max(74, f.home - 60); words.push({ x: ship.x, y: ship.y - 34, t: 1.6, text: g.kind, small: GIFT[g.kind] }); beep(500, 1100, .2, "sine", .07); }

  function pilot() { // plays by itself behind the title: stay under the nearest block, step away from bombs
    const danger = bombs.find(b => Math.abs(b.x - ship.x) < 26 && b.y > ship.y - 170 && b.y < ship.y); if (danger) return ship.x + (danger.x > ship.x && ship.x > 60 || ship.x > W - 60 ? -80 : 80);
    const t = boss || foes.reduce((a, f) => !a || Math.abs(f.x - ship.x) - f.y * .4 < Math.abs(a.x - ship.x) - a.y * .4 ? f : a, null); return t ? t.x + (boss ? 0 : slide * 9) : W / 2;
  }

  function step(dt) {
    for (const s of stars) { s.y += dt * 60 * s.z; if (s.y > H) { s.y = -4; s.x = rand(-600, W + 600); } }
    for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 1.5 * dt; b.vy *= 1 - 1.5 * dt; } bits = bits.filter(b => b.t > 0); for (const w of words) { w.t -= dt; w.y -= 26 * dt; } words = words.filter(w => w.t > 0); shake *= Math.exp(-9 * dt); if (banner && (banner.t -= dt) <= 0) banner = null;
    const live = mode === "play", demo = mode === "title"; if (mode === "pause") return; if (live) time += dt; if (mode === "lost" || mode === "won") { move(dt); return; }

    // the ship
    const goal = demo ? pilot() : aim, want = goal !== null ? Math.max(-1, Math.min(1, (goal - ship.x) / 26)) : (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    ship.v += (want * (goal !== null && !demo ? 720 : 430) - ship.v) * (1 - Math.exp(-14 * dt)); ship.x = Math.max(20, Math.min(W - 20, ship.x + ship.v * dt)); ship.cool -= dt; ship.safe -= dt; ship.fork -= dt;
    if ((demo || aim !== null || keys.Space) && ship.cool <= 0) { ship.cool = .19; for (const a of ship.fork > 0 ? [-.16, 0, .16] : [0]) shots.push({ x: ship.x, y: ship.y - 18, vx: Math.sin(a) * 620, vy: -Math.cos(a) * 620 }); beep(880, 300, .07, "square", .02); }
    move(dt);

    // hits
    for (const s of shots) {
      const f = foes.find(f => Math.abs(f.x - s.x) < f.size / 2 + 3 && Math.abs(f.y - s.y) < f.size / 2 + 6);
      if (f) { s.y = -99; f.hot = 1; if (--f.hp <= 0) { f.dead = true; gone(f); } else { burst(s.x, f.y + f.size / 2, "#ffd3a3", 3, 90); beep(240, 180, .05, "square", .025); } }
      else if (boss && boss.y > 60 && Math.abs(boss.x - s.x) < boss.size / 2 + 3 && Math.abs(boss.y - s.y) < boss.size / 2) { s.y = -99; boss.hp--; boss.hot = 1; score++; hud(); burst(s.x, boss.y + boss.size / 2, "#ffd3a3", 4, 130); beep(180 + (BEST - boss.hp) * 5, 90, .07, "square", .03); if (boss.hp <= 0) { for (let i = 0; i < 5; i++) burst(boss.x + rand(-40, 40), boss.y + rand(-40, 40), SHADE[1 + i % 3], 50, 380); shake = 26; words.push({ x: boss.x, y: boss.y, t: 2, text: `+${BEST}`, small: nice(bestDay) }); boss = null; bombs = []; beep(500, 30, 1.1, "sawtooth", .09); if (live) finish(true); else start(0); } }
    }
    shots = shots.filter(s => s.y > -20); foes = foes.filter(f => !f.dead);
    for (const b of bombs) if (Math.abs(b.x - ship.x) < 13 && Math.abs(b.y - ship.y) < 15) { b.y = H + 99; if (live) hurt(); }
    for (const g of gifts) if (Math.abs(g.x - ship.x) < 34 && Math.abs(g.y - ship.y) < 26) { g.y = H + 99; take(g); }
    bombs = bombs.filter(b => b.y < H + 20 && b.x > -20 && b.x < W + 20); gifts = gifts.filter(g => g.y < H + 30);
    if (!foes.length && !boss && mode !== "won" && mode !== "lost") start(wave + 1);
  }
  function move(dt) {
    for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; } for (const b of bombs) { b.x += b.vx * dt; b.y += b.vy * dt; } for (const g of gifts) g.y += 95 * dt;
    if (wait > 0) wait -= dt; const quick = 26 + wave * 7 + 60 / (1 + foes.length * .35), edge = foes.some(f => slide > 0 ? f.x > W - 24 : f.x < 24); if (edge && wait <= 0) { slide *= -1; for (const f of foes) f.home += 13; }
    for (const f of foes) { f.hot = Math.max(0, f.hot - dt * 6); f.late -= dt; if (f.late < 0) f.from *= Math.exp(-4 * dt); if (wait <= 0) f.x += slide * quick * dt; f.y = f.home + f.from; if (mode === "play" && f.y > ship.y - 24) { hurt(); for (const o of foes) o.home -= 90; } }
    if (foes.length && wait <= 0 && Math.random() < dt * (.45 + wave * .28)) { const f = foes[Math.random() * foes.length | 0]; bombs.push({ x: f.x, y: f.y + f.size / 2, vx: 0, vy: 165 + wave * 18 }); }
    if (boss) { boss.t += dt; boss.hot = Math.max(0, boss.hot - dt * 7); boss.y += (150 - boss.y) * (1 - Math.exp(-1.6 * dt)); boss.x = W / 2 + Math.sin(boss.t * .8) * (W / 2 - 90); boss.cool -= dt; const angry = 1 - boss.hp / BEST; if (boss.cool <= 0 && mode !== "won") { boss.cool = 1.35 - angry * .6; const n = angry > .6 ? 5 : 3; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .3; bombs.push({ x: boss.x, y: boss.y + 50, vx: Math.sin(a) * 190, vy: Math.cos(a) * 190 }); } beep(140, 70, .15, "sawtooth", .04); } }
  }

  // ---- drawing
  const FONT = 'Outfit, -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif', write = (text, x, y, size, colour, weight = 600) => { ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = colour; ctx.fillText(text, x, y); };
  function block(x, y, s, colour, hot, look) { // a commit square that has woken up: two eyes that follow the ship
    ctx.shadowColor = colour; ctx.shadowBlur = 12 * k; ctx.fillStyle = hot > .05 ? "#fff" : colour; ctx.beginPath(); ctx.roundRect(x - s / 2, y - s / 2, s, s, s * .2); ctx.fill(); ctx.shadowBlur = 0;
    const e = s * .13, d = Math.max(-1, Math.min(1, (look - x) / 200)) * s * .07; ctx.fillStyle = "#0b0e13"; for (const side of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + side * s * .2 - e / 2 + d, y - s * .08, e, s * .24, e / 2); ctx.fill(); }
  }
  function craft(x, y, lean) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(lean * .22); ctx.scale(1.15 - Math.abs(lean) * .12, 1.15); ctx.fillStyle = "#ff9d4d"; ctx.beginPath(); ctx.moveTo(-4, 9); ctx.lineTo(0, 17 + Math.random() * 11); ctx.lineTo(4, 9); ctx.fill();
    for (const [c, d] of CRAFT) { ctx.fillStyle = c; ctx.fill(d); } ctx.restore();
  }
  const CRAFT = [["#c9d6ea", "M0 -17L5 -3L16 8L16 12L5 9L-5 9L-16 12L-16 8L-5 -3Z"], ["#f4f8ff", "M0 -17L5 -3L5 9L-5 9L-5 -3Z"], ["#2b5fa8", "M0 -8L2.4 0H-2.4Z"]].map(([c, d]) => [c, new Path2D(d)]);
  function draw() {
    ctx.fillStyle = "#05070b"; ctx.fillRect(-left / k - 1, 0, innerWidth / k + 2, innerHeight / k + 1); ctx.save(); if (!calm && shake > .3) ctx.translate(rand(-shake, shake) * .5, rand(-shake, shake) * .5);
    ctx.fillStyle = "#cfdcf2"; for (const s of stars) { ctx.globalAlpha = .15 + s.z * .5; ctx.fillRect(s.x, s.y, s.z * 1.7, s.z * (mode === "play" ? 4 : 1.7)); } ctx.globalAlpha = 1; ctx.textAlign = "center";
    if (left > 30) { ctx.fillStyle = "#ffffff12"; ctx.fillRect(-1, 0, 1, H); ctx.fillRect(W, 0, 1, H); }
    for (const f of foes) block(f.x, f.y, f.size, SHADE[level(f.n)], f.hot, ship.x);
    if (boss) { block(boss.x, boss.y, boss.size, SHADE[3], boss.hot, ship.x); write(boss.hp, boss.x, boss.y + 42, 24, "#0b0e13", 700); }
    ctx.lineCap = "round"; ctx.strokeStyle = "#cfe6ff"; ctx.lineWidth = 3; ctx.beginPath(); for (const s of shots) { ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * .018, s.y - s.vy * .018); } ctx.stroke();
    ctx.fillStyle = "#ff6b57"; for (const b of bombs) { ctx.beginPath(); ctx.ellipse(b.x, b.y, 3.6, 7, 0, 0, 7); ctx.fill(); }
    for (const g of gifts) { ctx.fillStyle = "#0b0e13"; ctx.strokeStyle = "#79b0ff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(g.x - 30, g.y - 13, 60, 26, 13); ctx.fill(); ctx.stroke(); write(g.kind, g.x, g.y + 5, 14, "#cfe0ff"); }
    for (const b of bits) { ctx.globalAlpha = Math.min(1, b.t * 2.4); ctx.fillStyle = b.colour; ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); } ctx.globalAlpha = 1;
    if (mode !== "lost" && !(ship.safe > 0 && mode === "play" && Math.floor(ship.safe * 9) % 2)) { craft(ship.x, ship.y, ship.v / 430); if (ship.shield) { ctx.strokeStyle = "#79b0ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ship.x, ship.y, 27, 0, 7); ctx.stroke(); } }
    for (const w of words) { ctx.globalAlpha = Math.min(1, w.t * 2); write(w.text, Math.max(50, Math.min(W - 50, w.x)), w.y, 19, "#f0f6fc"); if (w.small) write(w.small, Math.max(90, Math.min(W - 90, w.x)), w.y + 17, 13, "#a3adba", 400); } ctx.globalAlpha = 1;
    if (banner && mode === "play") { ctx.globalAlpha = Math.min(1, banner.t * 2); write(banner.text, W / 2, H * .62, 44, "#f0f6fc", 700); write(banner.small, W / 2, H * .62 + 28, 17, "#a3adba", 400); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  hud(); start(Math.min(2, years.length - 1)); let last = performance.now();
  function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt / 2); step(dt / 2); draw(); requestAnimationFrame(loop); } requestAnimationFrame(loop);
  window.game = { play, start, get state() { return { mode, wave, score, lives, foes: foes.length, boss: boss?.hp, time }; } };
})().catch(e => { console.error(e); document.getElementById("text").textContent = "The game could not load. Try refreshing the page."; });
