// Space Flying — home screen. Renders a low-resolution scene and lets CSS scale
// it up with nearest-neighbour sampling, so every scene pixel is a crisp block.
(function () {
  'use strict';
  const SF = window.SF;
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const REF_H = 270;                      // scene height the sprites are designed for
  const ROCKET_ANGLE = 52 * Math.PI / 180; // clockwise from straight up
  const TITLE_ROWS = ['#f2ffff', '#b4f4ff', '#6adcff', '#4fa9ff', '#7c7dff', '#b35eff', '#e452cf'];
  const FLAME = ['#fff6c8', '#ffd95a', '#ff9a2e', '#f0524a', '#a8327a', '#4c2466'];

  let W = 0, H = 0, bg = null, twinkles = [], rocket = null, particles = [], layout = null;

  function rng(seed) {                    // mulberry32
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function spriteCanvas(s) {
    const c = makeCanvas(s.w, s.h), g = c.getContext('2d');
    const img = g.createImageData(s.w, s.h);
    for (let i = 0; i < s.px.length; i++) {
      const p = s.px[i];
      if (!p) continue;
      img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function rocketCanvas() {
    const rows = SF.ROCKET.rows, c = makeCanvas(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach(function (row, y) {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        g.fillStyle = SF.ROCKET.palette[row[x]];
        g.fillRect(x, y, 1, 1);
      }
    });
    return c;
  }

  // color is a string, or a function of the glyph row (0..6) for gradients.
  function drawText(g, str, x, y, scale, color) {
    for (let i = 0; i < str.length; i++) {
      const glyph = SF.FONT[str[i]];
      if (!glyph) continue;
      for (let r = 0; r < 7; r++) {
        g.fillStyle = typeof color === 'function' ? color(r) : color;
        for (let c = 0; c < 5; c++) {
          if (glyph[r][c] === '#') g.fillRect(x + (i * 6 + c) * scale, y + r * scale, scale, scale);
        }
      }
    }
  }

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
    const titleScale = Math.max(2, Math.min(4, Math.floor((W - 16) / SF.textWidth('SPACE FLYING'))));
    return { k: k, sun: sun, planets: planets, titleScale: titleScale, labels: k >= 0.95 };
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
    centreText(g, 'SPACE FLYING', ty + ts, ts, '#2a1458');
    centreText(g, 'SPACE FLYING', ty, ts, function (row) { return TITLE_ROWS[row]; });
    centreText(g, 'A DESKTOP GAME', H - 15, 1, '#737bb0');
    return c;
  }

  function build() {
    const scale = Math.max(2, Math.round(window.innerHeight / REF_H));
    W = Math.ceil(window.innerWidth / scale);
    H = Math.ceil(window.innerHeight / scale);
    canvas.width = W; canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    layout = computeLayout();
    bg = paintBackground();
    rocket = { sprite: rocketCanvas(), x: W * 0.6, y: H * 0.37, scale: layout.k >= 0.8 ? 2 : 1 };
    particles = [];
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
        particles.push({ x: tailX + (Math.random() - 0.5) * 3 * rocket.scale, y: tailY + (Math.random() - 0.5) * 3 * rocket.scale,
          vx: -dirX * speed - dirY * spread, vy: -dirY * speed + dirX * spread, age: 0, life: 0.45 + Math.random() * 0.6 });
      }
    }
    particles = particles.filter(function (p) { return (p.age += dt) < p.life; });
    particles.forEach(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.age / p.life;
      ctx.fillStyle = FLAME[Math.min(FLAME.length - 1, Math.floor(f * FLAME.length))];
      const size = f < 0.45 ? rocket.scale : 1;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    });

    ctx.save();
    ctx.translate(Math.round(rx), Math.round(ry));
    ctx.rotate(ROCKET_ANGLE);
    ctx.imageSmoothingEnabled = false;
    const w = rocket.sprite.width * rocket.scale;
    ctx.drawImage(rocket.sprite, -w / 2, -len / 2, w, len);
    ctx.restore();

    if (still || t % 1.3 < 0.85) centreText(ctx, 'COMING SOON', H - 30, 1, '#ffd95a');
  }

  let last = 0;
  function loop(ms) {
    const t = ms / 1000;
    frame(t, Math.min(0.05, t - last));
    last = t;
    if (!still) requestAnimationFrame(loop);
  }

  let pending = 0;
  window.addEventListener('resize', function () {
    clearTimeout(pending);
    pending = setTimeout(function () { build(); if (still) frame(0, 0); }, 120);
  });

  build();
  if (still) frame(0, 0); else requestAnimationFrame(loop);
})();
