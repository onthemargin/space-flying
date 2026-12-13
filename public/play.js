// Space Flying — plays a level: input, effects and drawing. The rules live in game.js.
(function () {
  'use strict';
  const SF = window.SF, G = window.SFG, Game = window.SFGame, S = Game.STRINGS;
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');

  const REF_H = 270;
  const FLAME = ['#fff6c8', '#ffd95a', '#ff9a2e', '#f0524a', '#a8327a', '#4c2466'];
  const DUST = ['#f2f2f6', '#c8cad6', '#9a9db0', '#6c6f86'];
  const SKY = ['#16235f', '#1f3a8f', '#2c5cc4', '#4a86e0', '#79b4f2', '#a9d8fb'];
  const STAR_SPEED = [6, 16, 36], STAR_COLOR = ['#474a78', '#7f86b8', '#cfd6ff'];
  const YELLOW = '#ffd95a', WHITE = '#f2ffff', DIM = '#9fdcff';
  const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Enter', 'Escape'];

  const level = Game.LEVELS[0];
  let W = 0, H = 0, state = null, space = null, stars = [], parts = [];
  let scroll = 0, clock = 0, shake = 0, paused = false, landed = false, saved = false, last = 0;
  const keys = {};

  // ---- art, built once -------------------------------------------------------
  const earth = SF.PLANETS[2];
  const art = {
    rocketUp: G.gridCanvas(SF.outline(SF.ROCKET), 1),
    heart: G.gridCanvas(SF.HEART, 2),
    earthBig: G.spriteCanvas(SF.planetSprite(Object.assign({}, earth, { r: 64, detail: 6.4, flip: true }))),
    earthSmall: G.spriteCanvas(SF.planetSprite(Object.assign({}, earth, { r: 13, detail: 1.3 }))),
    moonBig: G.spriteCanvas(SF.planetSprite(Object.assign({}, SF.MOON, { r: 46, detail: 11.5 }))),
    enemy: {},
  };
  art.rocketRight = G.rotateRight(art.rocketUp);
  Object.keys(SF.ALIENS).forEach(function (k) {   // [frame, alternate frame]
    const def = SF.ALIENS[k], a = G.gridCanvas(SF.outline(def), 1);
    art.enemy[k] = [a, def.alt ? G.gridCanvas(SF.outline(Object.assign({}, def, { rows: def.alt })), 1) : a];
  });

  // ---- text ------------------------------------------------------------------
  function centre(str, y, scale, color) {
    G.drawText(ctx, str, Math.round((W - SF.textWidth(str) * scale) / 2), Math.round(y), scale, color);
  }
  function banner(str, y, scale, color) {         // shrinks to fit, with a drop shadow
    while (scale > 1 && SF.textWidth(str) * scale > W - 12) scale--;
    centre(str, y + scale, scale, '#0b0820');
    centre(str, y, scale, color);
  }
  function blink() { return clock % 1.1 < 0.7; }
  function scoreText() { return S.score + String(state.score).padStart(6, '0'); }

  // ---- particles -------------------------------------------------------------
  function puff(x, y, vx, vy, life, colors, size) {
    parts.push({ x: x, y: y, vx: vx, vy: vy, age: 0, life: life, colors: colors, size: size || 2 });
  }
  function burst(x, y, n, speed, colors) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7);
      puff(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.3 + Math.random() * 0.5, colors, 2);
    }
  }
  // exhaust leaving (x, y) in direction (dx, dy)
  function exhaust(x, y, dx, dy, n, speed) {
    for (let i = 0; i < n; i++) {
      const v = speed * (0.6 + Math.random() * 0.7), side = (Math.random() - 0.5) * speed * 0.35;
      puff(x + (Math.random() - 0.5) * 5, y + (Math.random() - 0.5) * 5,
        dx * v - dy * side, dy * v + dx * side, 0.25 + Math.random() * 0.4, FLAME, 2);
    }
  }
  function drawParticles(dt) {
    parts = parts.filter(function (p) { return (p.age += dt) < p.life; });
    parts.forEach(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.age / p.life;
      ctx.fillStyle = p.colors[Math.min(p.colors.length - 1, Math.floor(f * p.colors.length))];
      const size = f < 0.5 ? p.size : 1;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    });
  }

  // ---- scenes ----------------------------------------------------------------
  function drawSpace() {
    ctx.drawImage(space, 0, 0);
    stars.forEach(function (s) {
      let x = (s.x - scroll * STAR_SPEED[s.layer]) % W;
      if (x < 0) x += W;
      ctx.fillStyle = STAR_COLOR[s.layer];
      ctx.fillRect(Math.floor(x), s.y, 1, 1);
    });
  }

  function drawLaunch() {
    const groundY = H - 36;
    const lift = state.ignited ? Math.max(0, state.t - 1.5) : 0;
    const rise = 45 * lift * lift;                  // how far the rocket has climbed
    const cam = Math.max(0, rise - 60);             // the camera follows once it is clear of the tower
    const gy = groundY + cam;

    drawSpace();
    const air = Math.max(0, 1 - cam / 230);         // the sky thins out into space
    if (air > 0) {
      ctx.globalAlpha = air;
      const band = Math.ceil(H / SKY.length);
      SKY.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * band, W, band); });
      ctx.fillStyle = '#eef6ff';                    // clouds
      [[0.12, 70, 34], [0.7, 48, 46], [0.86, 110, 28], [0.3, 130, 40]].forEach(function (c) {
        const y = Math.round(c[1] + cam * 0.6), x = Math.round(W * c[0]);
        ctx.fillRect(x, y, c[2], 5); ctx.fillRect(x + 6, y - 4, c[2] - 14, 4);
      });
      ctx.globalAlpha = 1;
    }
    if (gy < H) {
      ctx.fillStyle = '#2f8f4a'; ctx.fillRect(0, gy, W, H - gy);
      ctx.fillStyle = '#237a3c'; ctx.fillRect(0, gy + 7, W, H - gy);
      ctx.fillStyle = '#8a90a8'; ctx.fillRect(Math.round(W / 2) - 32, gy - 4, 64, 4);       // pad
      ctx.fillStyle = '#5a5f7a';                                                           // tower
      const tx = Math.round(W / 2) - 30;
      ctx.fillRect(tx, gy - 54, 4, 50); ctx.fillRect(tx + 10, gy - 54, 2, 50);
      for (let i = 0; i < 6; i++) ctx.fillRect(tx, gy - 54 + i * 9, 12, 2);
      if (!lift) ctx.fillRect(tx + 12, gy - 40, 8, 2);                                      // arm
    }

    const rw = art.rocketUp.width, rh = art.rocketUp.height;
    const rx = Math.round(W / 2 - rw / 2), ry = Math.round(gy - 4 - rh - rise);
    if (state.ignited && state.t > 1.1 && !paused) {
      exhaust(W / 2, ry + rh, 0, 1, lift ? 4 : 2, lift ? 130 : 50);
      if (lift) shake = Math.max(shake, 0.1);
    }
    drawParticles(frameDt);
    ctx.drawImage(art.rocketUp, rx, ry);

    if (!state.ignited) {
      banner(S.level, 26, 3, YELLOW);
      banner(level.title, 54, 2, WHITE);
      if (blink()) banner(S.press, 92, 1, WHITE);
      if (W >= SF.textWidth(S.controls) + 8) centre(S.controls, H - 16, 1, '#d8f5dc');
    } else if (state.t < 1.5) {
      banner(String(3 - Math.floor(state.t / 0.5)), 60, 6, YELLOW);
    } else if (state.t < 2.9) {
      banner(S.blast, 64, 3, YELLOW);
    }
  }

  function drawEntities() {
    state.enemies.forEach(function (e) {
      const img = art.enemy[e.type][Math.floor(e.age * 5) % 2];
      if (e.type === 'junk') {                      // debris tumbles in quarter turns
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y));
        ctx.rotate(Math.floor(e.age * 3) * Math.PI / 2);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        ctx.restore();
      } else {
        ctx.drawImage(img, Math.round(e.x - img.width / 2), Math.round(e.y - img.height / 2));
      }
    });
    state.shots.forEach(function (b) {
      ctx.fillStyle = YELLOW; ctx.fillRect(Math.round(b.x - 4), Math.round(b.y - 1), 8, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x + 2), Math.round(b.y - 1), 2, 2);
    });
    state.enemyShots.forEach(function (b) {
      ctx.fillStyle = '#ff5ad0'; ctx.fillRect(Math.round(b.x - 2), Math.round(b.y - 2), 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 1), 2, 2);
    });
  }

  function drawFlight(frozen) {
    const p = state.player, ft = state.flightT;
    drawSpace();
    const ex = 24 - ft * 16;                                    // Earth falls behind
    if (ex > -70) ctx.drawImage(art.earthBig, Math.round(ex - 64), Math.round(H * 0.6 - 64));
    const u = (ft - (level.duration - 24)) / 24;                // the Moon comes up ahead
    if (u > 0) {
      const mx = W + 50 - Math.min(1.2, u) * (W * 0.3 + 50);
      ctx.drawImage(art.moonBig, Math.round(mx - 46), Math.round(H * 0.44 - 46));
    }

    const img = art.rocketRight;
    if (!frozen && !paused) exhaust(p.x - img.width / 2, p.y, -1, 0, 2, 90);
    drawParticles(frozen ? 0 : frameDt);
    drawEntities();
    if (state.phase !== 'gameover' && (p.invuln <= 0 || Math.floor(clock * 12) % 2)) {
      ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height / 2));
    }
    drawHud();
    if (ft < 2.6 && state.phase === 'flight') banner(S.go, H * 0.3, 2, YELLOW);
  }

  function drawHud() {
    for (let i = 0; i < Game.PLAYER.hearts; i++) {
      ctx.globalAlpha = i < state.player.hearts ? 1 : 0.22;
      ctx.drawImage(art.heart, 6 + i * 17, 5);
    }
    ctx.globalAlpha = 1;
    const sc = scoreText();
    G.drawText(ctx, sc, W - SF.textWidth(sc) - 6, 7, 1, WHITE);

    const x0 = Math.round(W / 2) - 45, len = 90;                // journey meter
    ctx.fillStyle = '#3d4078';
    for (let x = 0; x < len; x += 3) ctx.fillRect(x0 + x, 10, 2, 1);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(x0 + Math.round(Game.progress(state) * len) - 1, 9, 3, 3);
    if (W >= 380) {
      G.drawText(ctx, S.earth, x0 - SF.textWidth(S.earth) - 5, 7, 1, '#737bb0');
      G.drawText(ctx, S.moon, x0 + len + 5, 7, 1, '#737bb0');
    }
  }

  function drawLanding() {
    const done = state.phase === 'complete';
    const gy = H - 46, u = done ? 1 : Math.min(1, state.t / 3.6), ease = 1 - (1 - u) * (1 - u);
    drawSpace();
    ctx.drawImage(art.earthSmall, Math.round(W * 0.12), Math.round(H * 0.5));

    ctx.fillStyle = '#aeb1c0'; ctx.fillRect(0, gy, W, H - gy);  // lunar surface
    ctx.fillStyle = '#d6d8e2'; ctx.fillRect(0, gy, W, 2);
    [[0.08, 10, 30], [0.27, 26, 44], [0.62, 8, 22], [0.74, 30, 52], [0.92, 14, 26], [0.45, 34, 18]].forEach(function (c) {
      const x = Math.round(W * c[0]), y = gy + c[1];
      ctx.fillStyle = '#80839a'; ctx.fillRect(x, y, c[2], 4); ctx.fillRect(x + 3, y - 1, c[2] - 6, 1);
      ctx.fillStyle = '#d6d8e2'; ctx.fillRect(x + 3, y + 4, c[2] - 6, 1);
    });

    const rw = art.rocketUp.width, rh = art.rocketUp.height;
    const ry = Math.round(-rh - 6 + (gy - rh + rh + 6) * ease);
    if (u < 1 && !paused) exhaust(W / 2, ry + rh, 0, 1, 3, 70);
    if (u >= 1 && !landed) {                                    // touchdown kicks up dust
      landed = true; shake = 0.25;
      for (let i = 0; i < 40; i++) {
        const dir = i % 2 ? 1 : -1;
        puff(W / 2 + dir * 8, gy - 2, dir * (20 + Math.random() * 90), -Math.random() * 26, 0.5 + Math.random() * 0.8, DUST, 2);
      }
    }
    drawParticles(frameDt);
    ctx.drawImage(art.rocketUp, Math.round(W / 2 - rw / 2), ry);

    if (done) {
      banner(S.complete, 30, 3, YELLOW);
      banner(S.reached, 62, 2, WHITE);
      banner(scoreText(), 88, 2, DIM);
      banner(S.next, 116, 1, '#b8bfd6');
      if (blink()) banner(S.home, 134, 1, WHITE);
    } else if (state.t > 3.8) {
      banner(S.touchdown, 60, 3, YELLOW);
    }
  }

  function veil() { ctx.fillStyle = 'rgba(7, 6, 15, 0.62)'; ctx.fillRect(0, 0, W, H); }

  // ---- loop ------------------------------------------------------------------
  let frameDt = 0;

  function input() {
    return {
      left: keys.ArrowLeft || keys.KeyA, right: keys.ArrowRight || keys.KeyD,
      up: keys.ArrowUp || keys.KeyW, down: keys.ArrowDown || keys.KeyS, fire: keys.Space,
    };
  }

  function react(e) {
    if (e.type === 'boom') burst(e.x, e.y, e.kind === 'junk' || e.kind === 'satellite' ? 12 : 18, 90,
      e.kind === 'junk' || e.kind === 'satellite' ? DUST : FLAME);
    else if (e.type === 'hit') burst(e.x, e.y, 4, 50, DUST);
    else if (e.type === 'hurt') { shake = 0.35; burst(e.x, e.y, 22, 120, FLAME); }
  }

  function remember() {                             // progress stays in this browser only
    if (saved) return;
    saved = true;
    try {
      localStorage.setItem('sf.reached', String(Math.max(2, Number(localStorage.getItem('sf.reached')) || 0)));
      localStorage.setItem('sf.best1', String(Math.max(state.score, Number(localStorage.getItem('sf.best1')) || 0)));
    } catch (err) { /* storage unavailable: nothing to save */ }
  }

  function frame(ms) {
    const t = ms / 1000;
    frameDt = paused ? 0 : Math.min(0.05, t - last);
    last = t;
    clock += Math.min(0.05, frameDt || 0.016);

    if (!paused) {
      Game.step(state, input(), frameDt);
      state.events.forEach(react);
      if (state.phase === 'flight') scroll += frameDt;
      if (state.phase === 'complete') remember();
    }
    shake = Math.max(0, shake - frameDt);

    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));
    if (state.phase === 'launch') drawLaunch();
    else if (state.phase === 'flight') drawFlight(false);
    else if (state.phase === 'gameover') drawFlight(true);
    else drawLanding();
    ctx.restore();

    if (state.phase === 'gameover') {
      veil();
      banner(S.over, H * 0.3, 4, '#e8405a');
      banner(scoreText(), H * 0.3 + 44, 2, WHITE);
      if (blink()) banner(S.retry, H * 0.3 + 72, 1, WHITE);
    } else if (paused) {
      veil();
      banner(S.paused, H * 0.36, 4, YELLOW);
      banner(S.resume, H * 0.36 + 42, 1, WHITE);
    }
    requestAnimationFrame(frame);
  }

  function restart() {
    state = Game.createGame(level, W, H, { skipLaunch: true });
    parts = []; scroll = 0; landed = false; saved = false;
  }

  function build() {
    const scale = Math.max(2, Math.round(window.innerHeight / REF_H));
    W = Math.ceil(window.innerWidth / scale);
    H = Math.ceil(window.innerHeight / scale);
    canvas.width = W; canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    space = G.spaceCanvas(W, H);
    const rand = G.rng(2024);
    stars = [];
    for (let i = 0; i < W * H / 420; i++) stars.push({ x: rand() * W, y: Math.floor(rand() * H), layer: Math.floor(rand() * 3) });
    if (state) { state.w = W; state.h = H; } else state = Game.createGame(level, W, H);
  }

  window.addEventListener('keydown', function (e) {
    if (KEYS.indexOf(e.code) < 0) return;
    e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'Escape' && (state.phase === 'flight' || paused)) paused = !paused;
    if (e.code === 'Enter') {
      if (state.phase === 'gameover') restart();
      else if (state.phase === 'complete') window.location.href = './';
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () {
    Object.keys(keys).forEach(function (k) { keys[k] = false; });
    if (state.phase === 'flight') paused = true;
  });

  let pending = 0;
  window.addEventListener('resize', function () { clearTimeout(pending); pending = setTimeout(build, 120); });

  build();
  requestAnimationFrame(frame);
})();
