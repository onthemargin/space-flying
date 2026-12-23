// Space Flying — home screen. Renders a low-resolution scene and lets CSS scale
// it up with nearest-neighbour sampling, so every scene pixel is a crisp block.
(function () {
  'use strict';
  const SF = window.SF, G = window.SFG, Scores = window.SFScores;
  const T = SF.TEXT;
  const canvas = document.getElementById('scene');
  const startBtn = document.getElementById('start');
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // a finger rather than a mouse: explain the on-screen buttons, not the keys
  let touch = window.matchMedia('(pointer: coarse)').matches;
  window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') touch = true; });
  window.addEventListener('keydown', function () { touch = false; });

  // The title tune. Browsers only let sound start from a key or a tap, so it begins at the
  // first one (or straight away where the browser allows it, e.g. coming back from the game).
  const Sound = window.SFAudio.create();
  try { Sound.setMuted(localStorage.getItem('sf.mute') === '1'); } catch (err) { /* storage unavailable */ }
  function tune() { Sound.unlock(); if (!Sound.playing) Sound.music('title'); }
  ['keydown', 'pointerup', 'touchend', 'click'].forEach(function (type) { window.addEventListener(type, tune); });
  window.addEventListener('keydown', function (e) {
    if (e.code !== 'KeyM' || e.repeat) return;
    Sound.setMuted(!Sound.muted);
    try { localStorage.setItem('sf.mute', Sound.muted ? '1' : '0'); } catch (err) { /* storage unavailable */ }
  });
  document.addEventListener('visibilitychange', function () { Sound.pause(document.hidden); });
  tune();

  const REF_H = 270;                      // scene height the sprites are designed for
  const ROCKET_ANGLE = 52 * Math.PI / 180; // clockwise from straight up
  const TITLE_ROWS = ['#f2ffff', '#b4f4ff', '#6adcff', '#4fa9ff', '#7c7dff', '#b35eff', '#e452cf'];
  const FLAME = ['#fff6c8', '#ffd95a', '#ff9a2e', '#f0524a', '#a8327a', '#4c2466'];

  let hot = false;
  let W = 0, H = 0, cssW = 0, cssH = 0, scores = [], bg = null, twinkles = [], rocket = null, particles = [], layout = null;

  const makeCanvas = G.makeCanvas, spriteCanvas = G.spriteCanvas, drawText = G.drawText, rng = G.rng;
  function rocketCanvas() { return G.gridCanvas(SF.outline(SF.ROCKET), 1); }

  function centreText(g, str, y, scale, color) {
    drawText(g, str, Math.round((W - SF.textWidth(str) * scale) / 2), y, scale, color);
  }

  // Where everything sits, in scene pixels.
  function computeLayout() {
    const k = Math.max(0.45, Math.min(1.25, W / 480));
    const sunR = Math.round(0.3 * REF_H * k);
    const sun = { x: -Math.round(sunR * 0.36), y: Math.round(H * 0.655), r: sunR };
    const planets = SF.PLANETS.map(function (p) {
      return Object.assign({}, p, { r: Math.max(3, Math.round(p.r * k)) });
    });
    const half = planets.map(function (p) { return p.rings ? Math.round(p.r * 1.85) : p.r; });
    const left = sun.x + sun.r + 2, right = W - 14;
    const total = half.reduce(function (a, b) { return a + 2 * b; }, 0);
    const gap = Math.max(3, (right - left - total) / planets.length);
    const lift = [10, -8, 12, -13, 6, -11, 9, -5];
    let x = left;
    planets.forEach(function (p, i) {
      x += gap;
      p.x = Math.round(x + half[i]);
      p.y = Math.round(H * 0.66 + lift[i] * k);
      x += 2 * half[i];
    });
    const titleScale = Math.max(2, Math.min(4, Math.floor((W - 16) / SF.textWidth(T.title))));
    // start button
    const bs = k >= 0.8 ? 2 : 1;
    const bw = (SF.textWidth(T.start) + 12) * bs, bh = 13 * bs;
    const button = { x: Math.round((W - bw) / 2), y: H - bh - 17, w: bw, h: bh, scale: bs };   // the controls line sits below it
    return { k: k, sun: sun, planets: planets, titleScale: titleScale, labels: k >= 0.95, button: button };
  }

  function paintBackground() {
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const img = g.createImageData(W, H), d = img.data, sun = layout.sun;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // deep space with a dithered violet/blue nebula
        const n = SF.noise(x / 70, y / 55, 5) * 0.6 + SF.noise(x / 24, y / 22, 6) * 0.3 + SF.noise(x / 9, y / 9, 7) * 0.1;
        const m = SF.noise(x / 90 + 30, y / 70, 8);
        const lvl = Math.max(0, Math.min(3, Math.floor((n - 0.42) * 9 + SF.bayer(x, y))));
        let r = 7 + lvl * (m > 0.5 ? 9 : 3), gr = 6 + lvl * 3, b = 16 + lvl * (m > 0.5 ? 13 : 17);

        // sun: banded disc plus a dithered corona
        const dist = Math.hypot(x - sun.x, y - sun.y) / sun.r;
        if (dist <= 1) {
          const t = dist + (SF.bayer(x, y) - 0.5) * 0.09 + (SF.noise(x / 6, y / 6, 9) - 0.5) * 0.08;
          const col = t < 0.55 ? [255, 246, 200] : t < 0.74 ? [255, 221, 104] : t < 0.9 ? [255, 174, 52] : [250, 122, 34];
          r = col[0]; gr = col[1]; b = col[2];
        } else if (dist < 1.6) {
          const glow = (1.6 - dist) / 0.6;
          if (glow * glow > SF.bayer(x, y) + 0.04) { r = 150 + glow * 90; gr = 50 + glow * 60; b = 40; }
          else { r += glow * 50; gr += glow * 14; }
        }
        const i = (y * W + x) * 4;
        d[i] = r; d[i + 1] = gr; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // stars
    const rand = rng(1977);
    twinkles = [];
    const count = Math.round(W * H / 300);
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rand() * W), y = Math.floor(rand() * H), v = rand();
      if (Math.hypot(x - sun.x, y - sun.y) < sun.r * 1.3) continue;
      if (v > 0.93) twinkles.push({ x: x, y: y, phase: rand() * 6.28, speed: 1 + rand() * 2.5, big: v > 0.975 });
      else {
        g.fillStyle = v > 0.7 ? '#cfd6ff' : v > 0.35 ? '#7f86b8' : '#474a78';
        g.fillRect(x, y, 1, 1);
      }
    }

    // dotted orbits, centred on the sun
    g.fillStyle = '#3d4078';
    layout.planets.forEach(function (p) {
      const rad = Math.hypot(p.x - sun.x, p.y - sun.y);
      const steps = Math.floor(rad * 2 * Math.PI / 3);
      for (let s = 0; s < steps; s += 2) {
        const a = s / steps * 2 * Math.PI;
        const x = Math.round(sun.x + Math.cos(a) * rad), y = Math.round(sun.y + Math.sin(a) * rad);
        if (x >= 0 && x < W && y >= 0 && y < H) g.fillRect(x, y, 1, 1);
      }
    });

    // planets and their names
    layout.planets.forEach(function (p) {
      const s = SF.planetSprite(p);
      g.drawImage(spriteCanvas(s), p.x - s.cx, p.y - s.cy);
      if (layout.labels) {
        const below = p.rings ? s.h - s.cy : p.r;
        const tw = SF.textWidth(p.name);
        drawText(g, p.name, Math.min(W - tw - 3, p.x - Math.floor(tw / 2)), p.y + below + 4, 1, '#737bb0');
      }
    });
    if (layout.labels) drawText(g, 'SUN', 6, sun.y - 3, 1, '#b5561c');

    // title: drop shadow, then a top-to-bottom gradient
    const ts = layout.titleScale, ty = Math.round(H * 0.1);
    centreText(g, T.title, ty + ts, ts, '#2a1458');
    centreText(g, T.title, ty, ts, function (row) { return TITLE_ROWS[row]; });
    if (W >= SF.textWidth(T.tagline) + 8) centreText(g, T.tagline, ty + 8 * ts + 6, 1, '#9fdcff');
    return c;
  }

  function build() {
    const size = G.fit(canvas);
    W = size.W; H = size.H; cssW = size.cssW; cssH = size.cssH;
    ctx.imageSmoothingEnabled = false;
    try { scores = Scores.load(localStorage); } catch (err) { scores = []; }
    layout = computeLayout();
    bg = paintBackground();
    rocket = { sprite: rocketCanvas(), x: W * 0.6, y: H * 0.37, scale: layout.k >= 0.8 ? 1 : 0.5, puff: layout.k >= 0.8 ? 2 : 1 };
    particles = [];

    // the real <button> sits invisibly over the one drawn on the canvas
    const b = layout.button, sx = cssW / W, sy = cssH / H;
    startBtn.style.left = b.x * sx + 'px'; startBtn.style.top = b.y * sy + 'px';
    startBtn.style.width = b.w * sx + 'px'; startBtn.style.height = b.h * sy + 'px';
  }

  function drawButton(t) {
    const b = layout.button, u = b.scale;
    ctx.fillStyle = '#0b0820';                       // drop shadow
    ctx.fillRect(b.x + u, b.y + 2 * u, b.w, b.h);
    ctx.fillStyle = hot ? '#f2ffff' : (still || t % 1.2 < 0.6) ? '#6adcff' : '#b35eff';
    ctx.fillRect(b.x + u, b.y, b.w - 2 * u, b.h);    // border with clipped corners
    ctx.fillRect(b.x, b.y + u, b.w, b.h - 2 * u);
    ctx.fillStyle = hot ? '#4a34b0' : '#1c1450';
    ctx.fillRect(b.x + u, b.y + u, b.w - 2 * u, b.h - 2 * u);
    drawText(ctx, T.start, b.x + Math.round((b.w - SF.textWidth(T.start) * u) / 2), b.y + 3 * u, u, '#f2ffff');
  }

  // How to play, always on screen under the button.
  function drawControls() {
    const str = touch ? T.touchControls : T.controls;
    const y = H - 11, x = Math.round((W - SF.textWidth(str)) / 2);
    drawText(ctx, str, x + 1, y + 1, 1, '#0b0820');
    drawText(ctx, str, x, y, 1, '#ffd95a');
  }

  // Like a cabinet left alone: every so often the top scores come up over the scene.
  function showingScores(t) { return !still && scores.length > 0 && t % 20 > 12; }
  function drawTopScores() {
    const u = H >= 250 ? 2 : 1, rows = scores.length * 9 * u, top = layout.button.y - 8;
    const y = Math.max(4, Math.round((top - rows - 30) / 2));
    ctx.fillStyle = 'rgba(7, 6, 15, 0.84)';
    ctx.fillRect(0, 0, W, top);
    const tw = SF.textWidth(T.top) * 3;
    drawText(ctx, T.top, Math.round((W - tw) / 2), y + 3, 3, '#2a1458');
    drawText(ctx, T.top, Math.round((W - tw) / 2), y, 3, function (row) { return TITLE_ROWS[row]; });
    G.drawScores(ctx, W, y + 30, scores, u, -1, false);
  }

  function frame(t, dt) {
    ctx.drawImage(bg, 0, 0);

    twinkles.forEach(function (s) {
      const v = Math.sin(t * s.speed + s.phase);
      ctx.fillStyle = v > 0.3 ? '#ffffff' : v > -0.5 ? '#aab2e6' : '#4a4d7c';
      ctx.fillRect(s.x, s.y, 1, 1);
      if (s.big && v > 0.55) {
        ctx.fillStyle = '#aab2e6';
        ctx.fillRect(s.x - 1, s.y, 1, 1); ctx.fillRect(s.x + 1, s.y, 1, 1);
        ctx.fillRect(s.x, s.y - 1, 1, 1); ctx.fillRect(s.x, s.y + 1, 1, 1);
      }
    });

    // rocket: gentle drift, exhaust streaming out behind it
    const dirX = Math.sin(ROCKET_ANGLE), dirY = -Math.cos(ROCKET_ANGLE);
    const rx = rocket.x + Math.sin(t * 0.7) * 5, ry = rocket.y + Math.sin(t * 1.3) * 3;
    const len = rocket.sprite.height * rocket.scale;
    const tailX = rx - dirX * len * 0.46, tailY = ry - dirY * len * 0.46;

    if (!still) {
      for (let i = 0; i < 3; i++) {
        const speed = 45 + Math.random() * 50, spread = (Math.random() - 0.5) * 22;
        particles.push({ x: tailX + (Math.random() - 0.5) * 3 * rocket.puff, y: tailY + (Math.random() - 0.5) * 3 * rocket.puff,
          vx: -dirX * speed - dirY * spread, vy: -dirY * speed + dirX * spread, age: 0, life: 0.45 + Math.random() * 0.6 });
      }
    }
    particles = particles.filter(function (p) { return (p.age += dt) < p.life; });
    particles.forEach(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.age / p.life;
      ctx.fillStyle = FLAME[Math.min(FLAME.length - 1, Math.floor(f * FLAME.length))];
      const size = f < 0.45 ? rocket.puff : 1;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    });

    ctx.save();
    ctx.translate(Math.round(rx), Math.round(ry));
    ctx.rotate(ROCKET_ANGLE);
    ctx.imageSmoothingEnabled = false;
    const w = rocket.sprite.width * rocket.scale;
    ctx.drawImage(rocket.sprite, -w / 2, -len / 2, w, len);
    ctx.restore();

    if (!Sound.running && !Sound.muted && !still) {   // say how to get the music going
      const hint = touch ? T.touchMusic : T.music;
      drawText(ctx, hint, Math.round((W - SF.textWidth(hint)) / 2), 4, 1, '#737bb0');
    }
    if (showingScores(t)) drawTopScores();
    drawButton(t);
    drawControls();
  }

  let last = 0;
  function loop(ms) {
    const t = ms / 1000;
    frame(t, Math.min(0.05, t - last));
    last = t;
    if (!still) requestAnimationFrame(loop);
  }

  // With animation off, nothing repaints by itself.
  function repaint() { if (still) frame(performance.now() / 1000, 0); }
  function setHot(v) { hot = v; repaint(); }
  startBtn.addEventListener('mouseenter', function () { setHot(true); });
  startBtn.addEventListener('mouseleave', function () { setHot(document.activeElement === startBtn); });
  startBtn.addEventListener('focus', function () { setHot(true); });
  startBtn.addEventListener('blur', function () { setHot(false); });
  startBtn.addEventListener('click', function () { window.location.href = 'play.html'; });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target !== startBtn) startBtn.click();
  });

  let pending = 0;
  function rebuild() {
    clearTimeout(pending);
    pending = setTimeout(function () { build(); if (still) frame(0, 0); }, 120);
  }
  window.addEventListener('resize', rebuild);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', rebuild);

  build();
  if (still) frame(0, 0); else requestAnimationFrame(loop);
})();
