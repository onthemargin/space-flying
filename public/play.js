// Space Flying — plays a level: input, effects and drawing. The rules live in game.js.
(function () {
  'use strict';
  const SF = window.SF, G = window.SFG, Game = window.SFGame, Scores = window.SFScores, S = Game.STRINGS;
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');

  const FLAME = ['#fff6c8', '#ffd95a', '#ff9a2e', '#f0524a', '#a8327a', '#4c2466'];
  const DUST = ['#f2f2f6', '#c8cad6', '#9a9db0', '#6c6f86'];
  const SKY = ['#16235f', '#1f3a8f', '#2c5cc4', '#4a86e0', '#79b4f2', '#a9d8fb'];
  const STAR_SPEED = [6, 16, 36], STAR_COLOR = ['#474a78', '#7f86b8', '#cfd6ff'];
  const YELLOW = '#ffd95a', WHITE = '#f2ffff', DIM = '#9fdcff';
  const PINK = ['#ffffff', '#ffc2cc', '#e8405a', '#9a1f3f'];
  const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Enter', 'Escape', 'Backspace', 'KeyM'];
  const CONFETTI = ['#ff5ad0', '#ffd95a', '#6adcff', '#7cf08a', '#ff9a2e', '#b35eff', '#f2ffff'];
  const GROUND = 46;        // the ground line sits this far above the bottom edge

  const LEVELS = Game.LEVELS;
  // Practice: play.html?level=3 starts at level 3, and &at=40 joins it 40 seconds into the flight.
  const query = new URLSearchParams(window.location.search);
  let index = Math.max(0, Math.min(LEVELS.length - 1, (parseInt(query.get('level'), 10) || 1) - 1));
  const joinAt = Math.max(0, Math.min(999, parseFloat(query.get('at')) || 0));
  let level = LEVELS[index];
  let W = 0, H = 0, state = null, space = null, stars = [], parts = [], confetti = [];
  let scroll = 0, clock = 0, shake = 0, paused = false, landed = false, last = 0;
  let ended = 9;            // seconds since the flight last ended or a results screen changed
  let carry = 0;            // score brought into this level
  // 'play', or after the game ends: 'entry' (initials) then 'table' (top scores)
  let mode = 'play', entry = null, table = null, rank = -1, won = false;
  const keys = {};
  // sound: effects and a tune per level, all synthesised; M (or the note button) mutes, and that is remembered
  const Sound = window.SFAudio.create();
  try { Sound.setMuted(localStorage.getItem('sf.mute') === '1'); } catch (err) { /* storage unavailable */ }
  let heard = null;         // the phase the sound last reacted to
  let touch = false;        // true once a finger is steering: on-screen buttons and their wording

  // ---- art, built once -------------------------------------------------------
  const art = {
    rocketUp: G.gridCanvas(SF.outline(SF.ROCKET), 1),
    heart: G.gridCanvas(SF.HEART, 2),
    enemy: {},
  };
  art.rocketRight = G.rotateRight(art.rocketUp);
  art.enemy.heart = [art.heart, art.heart];
  LEVELS.forEach(function (L) {                   // [frame, alternate frame]
    Object.keys(L.sprites).forEach(function (k) {
      const def = L.sprites[k], a = G.gridCanvas(SF.outline(def), 1);
      art.enemy[k] = [a, def.alt ? G.gridCanvas(SF.outline(Object.assign({}, def, { rows: def.alt })), 1) : a];
      art.enemy[k].spin = !!def.spin;
    });
  });

  // Planets for the scenery, drawn at whatever size a level asks for and kept.
  const WORLDS = {};
  SF.PLANETS.concat([SF.MOON]).forEach(function (p) { WORLDS[p.name] = p; });
  const discs = new Map();
  function drawPlanet(name, r, cx, cy, flip) {
    const p = WORLDS[name];
    r = Math.max(2, Math.min(96, Math.round(r)));
    if (!p) return;
    const key = name + r + (flip ? 'f' : '');
    let d = discs.get(key);
    if (!d) {
      if (discs.size > 160) discs.clear();
      const sp = SF.planetSprite(Object.assign({}, p, { r: r, detail: r / p.r, flip: !!flip }));
      d = { img: G.spriteCanvas(sp), cx: sp.cx, cy: sp.cy };
      discs.set(key, d);
    }
    ctx.drawImage(d.img, Math.round(cx - d.cx), Math.round(cy - d.cy));
  }
  function sceneEnv(extra) {
    return Object.assign({ W: W, H: H, clock: clock, drawPlanet: drawPlanet }, extra);
  }

  // ---- text ------------------------------------------------------------------
  function centre(str, y, scale, color) {
    G.drawText(ctx, str, Math.round((W - SF.textWidth(str) * scale) / 2), Math.round(y), scale, color);
  }
  function banner(str, y, scale, color) {         // shrinks to fit, with a drop shadow
    while (scale > 1 && SF.textWidth(str) * scale > W - 12) scale--;
    centre(str, y + scale, scale, '#0b0820');
    centre(str, y, scale, color);
  }
  function say(key) { return touch ? S.touch[key] : S[key]; }   // prompts name the buttons in use
  function blink() { return clock % 1.1 < 0.7; }
  function six(n) { return String(n).padStart(6, '0'); }
  function scoreText() { return S.score + six(state.score); }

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

  // Confetti for a landing: paper squares that tumble and sway on the way down.
  function throwConfetti(n, fromTop) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = 40 + Math.random() * 110;
      confetti.push(fromTop
        ? { x: Math.random() * W, y: -4 - Math.random() * 30, vx: 0, vy: 25 + Math.random() * 45, age: 0, life: 9,
            color: CONFETTI[i % CONFETTI.length], sway: Math.random() * 6.283 }
        : { x: W / 2, y: H - GROUND - 30, vx: Math.cos(a) * v, vy: -Math.abs(Math.sin(a)) * v - 40, age: 0, life: 6,
            color: CONFETTI[i % CONFETTI.length], sway: Math.random() * 6.283 });
    }
  }
  function drawConfetti(dt) {
    confetti = confetti.filter(function (c) { return (c.age += dt) < c.life && c.y < H + 4; });
    confetti.forEach(function (c) {
      c.vy = Math.min(55, c.vy + 90 * dt); c.vx *= 1 - 1.5 * dt;
      c.x += (c.vx + Math.sin(c.age * 4 + c.sway) * 18) * dt; c.y += c.vy * dt;
      const flat = Math.sin(c.age * 9 + c.sway) > 0;            // tumbling: wide, then edge-on
      ctx.fillStyle = c.color;
      ctx.fillRect(Math.round(c.x), Math.round(c.y), flat ? 3 : 2, flat ? 2 : 3);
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
    const lift = state.ignited ? Math.max(0, state.t - 1.5) : 0;
    const rise = 45 * lift * lift;                  // how far the rocket has climbed
    const cam = Math.max(0, rise - 60);             // the camera follows once it is clear of the tower
    const gy = H - GROUND + cam;

    drawSpace();
    // level 1 leaves from Earth; every later level leaves from where the last one landed
    const site = index ? LEVELS[index - 1].scene.ground : level.scene.origin;
    site(ctx, sceneEnv({ gy: gy, cam: cam, lifted: lift > 0 }));
    ctx.globalAlpha = 1;

    const rw = art.rocketUp.width, rh = art.rocketUp.height;
    const rx = Math.round(W / 2 - rw / 2), ry = Math.round(gy - rh - rise);
    if (state.ignited && state.t > 1.1 && !paused) {
      exhaust(W / 2, ry + rh, 0, 1, lift ? 4 : 2, lift ? 130 : 50);
      if (lift) shake = Math.max(shake, 0.1);
    }
    drawParticles(frameDt);
    ctx.drawImage(art.rocketUp, rx, ry);

    if (!state.ignited) {
      banner(S.level + level.number, 26, 3, YELLOW);
      banner(level.title, 54, 2, WHITE);
      if (blink()) banner(say('press'), 92, 1, WHITE);
      banner(say('controls'), H - 16, 1, '#f2ffff');
    } else if (state.t < 1.5) {
      banner(String(3 - Math.floor(state.t / 0.5)), 60, 6, YELLOW);
    } else if (state.t < 2.9) {
      banner(S.blast, 64, 3, YELLOW);
    }
  }

  function drawEntities() {
    state.enemies.forEach(function (e) {
      const img = art.enemy[e.type][Math.floor(e.age * 5) % 2];
      if (e.type === 'heart') {                     // a heart to collect bobs gently
        ctx.drawImage(img, Math.round(e.x - 7), Math.round(e.y - 6 + Math.sin(e.age * 5) * 2));
      } else if (art.enemy[e.type].spin) {          // debris tumbles in quarter turns
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y));
        ctx.rotate(Math.floor(e.age * 3) * Math.PI / 2);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        ctx.restore();
      } else {
        ctx.drawImage(img, Math.round(e.x - img.width / 2), Math.round(e.y - img.height / 2));
      }
      const T = Game.TYPES[e.type];
      if (T.boss) {                                 // the boss shows how much it has left
        const bw = T.w, x0 = Math.round(e.x - bw / 2), y0 = Math.round(e.y - T.h / 2 - 6);
        ctx.fillStyle = '#0b0820'; ctx.fillRect(x0 - 1, y0 - 1, bw + 2, 4);
        ctx.fillStyle = '#e8405a'; ctx.fillRect(x0, y0, Math.max(1, Math.round(bw * e.hp / T.hp)), 2);
      }
    });
    state.shots.forEach(function (b) {
      ctx.fillStyle = YELLOW; ctx.fillRect(Math.round(b.x - 4), Math.round(b.y - 1), 8, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x + 2), Math.round(b.y - 1), 2, 2);
    });
    state.enemyShots.forEach(function (b) {
      ctx.fillStyle = level.shot; ctx.fillRect(Math.round(b.x - 2), Math.round(b.y - 2), 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 1), 2, 2);
    });
  }

  function drawFlight(frozen) {
    const p = state.player, ft = state.flightT;
    drawSpace();
    level.scene.backdrop(ctx, sceneEnv({ t: ft, duration: level.duration }));
    ctx.globalAlpha = 1;

    const img = art.rocketRight;
    if (!frozen && !paused) exhaust(p.x - img.width / 2, p.y, -1, 0, 2, 90);
    drawParticles(frozen ? 0 : frameDt);
    drawEntities();
    if (state.phase !== 'gameover' && (p.invuln <= 0 || Math.floor(clock * 12) % 2)) {
      ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height / 2));
    }
    drawHud();
    if (ft < 2.6 && state.phase === 'flight') banner(level.go, H * 0.3, 2, YELLOW);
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
      G.drawText(ctx, level.fromShort, x0 - SF.textWidth(level.fromShort) - 5, 7, 1, '#9aa2d0');
      G.drawText(ctx, level.toShort, x0 + len + 5, 7, 1, '#9aa2d0');
    }
  }

  function drawLanding() {
    const done = state.phase === 'complete';
    const gy = H - GROUND, u = done ? 1 : Math.min(1, state.t / 3.6), ease = 1 - (1 - u) * (1 - u);
    drawSpace();
    level.scene.ground(ctx, sceneEnv({ gy: gy, cam: 0, lifted: false }));
    ctx.globalAlpha = 1;

    const rw = art.rocketUp.width, rh = art.rocketUp.height;
    const ry = Math.round(-rh - 6 + (gy - rh + rh + 6) * ease);
    if (u < 1 && !paused) exhaust(W / 2, ry + rh, 0, 1, 3, 70);
    if (u >= 1 && !landed) {                                    // touchdown kicks up dust, then the party starts
      landed = true; shake = 0.25;
      Sound.sfx('touchdown'); Sound.sfx('cheer');
      throwConfetti(90, false); throwConfetti(140, true);
      for (let i = 0; i < 40; i++) {
        const dir = i % 2 ? 1 : -1;
        puff(W / 2 + dir * 8, gy - 2, dir * (20 + Math.random() * 90), -Math.random() * 26, 0.5 + Math.random() * 0.8, DUST, 2);
      }
    }
    drawParticles(frameDt);
    ctx.drawImage(art.rocketUp, Math.round(W / 2 - rw / 2), ry);

    if (landed && !paused && confetti.length < 160 && Math.random() < 0.5) throwConfetti(2, true);   // it keeps raining
    drawConfetti(frameDt);
    const cheer = S.cheers[index % S.cheers.length], party = CONFETTI[Math.floor(clock * 6) % CONFETTI.length];
    if (done && mode === 'play') {
      const final = index === LEVELS.length - 1;
      banner(final ? S.welcome : S.level + level.number + S.complete, 26, 3, YELLOW);
      banner(level.reached, 56, 2, WHITE);
      banner(cheer, 82 + Math.round(Math.sin(clock * 6) * 2), 2, party);
      banner(scoreText(), 108, 2, DIM);
      if (final) banner(S.won, 132, 1, '#f2ffff');
      if (blink()) banner(final ? say('go') : say('next') + (level.number + 1), final ? 146 : 134, 1, WHITE);
    } else if (!done && state.t > 3.8) {
      banner(S.touchdown, 50, 3, YELLOW);
      banner(cheer, 84 + Math.round(Math.sin(clock * 6) * 2), 2, party);
    }
  }

  // ---- top scores ------------------------------------------------------------
  function drawEntry() {
    veil();
    const y = Math.max(14, Math.round(H * 0.16));
    banner(S.newTop, y, 3, YELLOW);
    banner(scoreText(), y + 32, 2, WHITE);
    banner(S.initials, y + 62, 1, DIM);
    const u = 5, cw = 6 * u, x0 = Math.round((W - 3 * cw + u) / 2), ly = y + 82;
    const name = Scores.entryName(entry);
    for (let i = 0; i < 3; i++) {
      const on = i === entry.pos;
      G.drawText(ctx, name[i], x0 + i * cw, ly, u, on ? YELLOW : WHITE);
      if (on && blink()) { ctx.fillStyle = YELLOW; ctx.fillRect(x0 + i * cw, ly + 8 * u, 5 * u, u); }
    }
    banner(say('initialsHow'), ly + 10 * u + 8, 1, '#f2ffff');
  }

  function drawTable() {
    veil();
    const u = H >= 250 ? 2 : 1, y = Math.max(8, Math.round((H - (36 + table.length * 9 * u + 22)) / 2));
    banner(S.top, y, 3, YELLOW);
    G.drawScores(ctx, W, y + 36, table, u, rank, blink());
    if (blink()) banner(won ? say('home') : say('retry'), y + 36 + table.length * 9 * u + 10, 1, WHITE);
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
    if (e.type === 'boom') {
      const T = Game.TYPES[e.kind];
      Sound.sfx(T.boss ? 'bigboom' : 'boom');
      burst(e.x, e.y, T.boss ? 90 : T.hazard ? 12 : 18, T.boss ? 170 : 90, T.hazard ? DUST : FLAME);
      if (T.boss) shake = 0.6;
    }
    else if (e.type === 'hit') { Sound.sfx('hit'); burst(e.x, e.y, 4, 50, DUST); }
    else if (e.type === 'pickup') { Sound.sfx('pickup'); burst(e.x, e.y, 14, 70, PINK); }
    else if (e.type === 'hurt') { Sound.sfx('hurt'); shake = 0.35; burst(e.x, e.y, 22, 120, FLAME); }
    else if (e.type === 'shot') Sound.sfx('shot');
    else if (e.type === 'enemyShot') Sound.sfx('enemyShot');
    else if (e.type === 'ignite') Sound.sfx('launch');
  }

  // The music follows the phase: a tune for the flight, quiet for the landing, a sting when the game ends.
  function soundtrack() {
    if (state.phase === heard) return;
    heard = state.phase;
    if (heard === 'flight') Sound.music(level.number);
    else { Sound.music(null); if (heard === 'gameover') Sound.sfx('gameover'); }
  }

  function remember() {                             // progress stays in this browser only
    try {
      localStorage.setItem('sf.reached', String(Math.max(level.number + 1, Number(localStorage.getItem('sf.reached')) || 0)));
    } catch (err) { /* storage unavailable: nothing to save */ }
  }

  function startLevel(i, score, skipLaunch) {
    index = i; level = LEVELS[i]; carry = score;
    state = Game.createGame(level, W, H, { skipLaunch: skipLaunch, score: score });
    parts = []; confetti = []; scroll = 0; landed = false; paused = false; mode = 'play'; heard = null;
  }

  // The run is over (out of hearts, or home again): initials if the score makes the table.
  function finish() {
    won = state.phase === 'complete';
    table = Scores.load(localStorage);
    rank = -1;
    if (Scores.qualifies(table, state.score)) { entry = Scores.entry(); mode = 'entry'; } else mode = 'table';
    ended = 0;
  }
  function confirmEntry() {
    const r = Scores.add(table, Scores.entryName(entry), state.score, level.number);
    table = r.list; rank = r.rank;
    Scores.save(localStorage, table);
    mode = 'table'; ended = 0;
  }

  function onEnter() {
    if (ended < 1.2) return;                        // a held or mashed button must not skip the screen that just appeared
    if (mode === 'table') {
      if (won) window.location.href = './';
      else startLevel(index, carry, true);          // try this level again with the score you brought into it
    } else if (state.phase === 'gameover') finish();
    else if (state.phase === 'complete') {
      if (index === LEVELS.length - 1) finish();
      else startLevel(index + 1, state.score, false);
    }
  }

  function frame(ms) {
    const t = ms / 1000;
    frameDt = paused ? 0 : Math.min(0.05, t - last);
    last = t;
    clock += Math.min(0.05, frameDt || 0.016);

    Sound.pause(paused);
    if (!paused) {
      Game.step(state, input(), frameDt);
      state.events.forEach(react);
      soundtrack();
      if (state.phase === 'flight') scroll += frameDt;
      if (state.phase === 'complete' && state.t === 0) remember();
      if (state.phase === 'flight' || state.phase === 'landing') ended = 0;
    }
    ended += Math.min(0.05, frameDt || 0.016);
    shake = Math.max(0, shake - frameDt);

    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));
    if (state.phase === 'launch') drawLaunch();
    else if (state.phase === 'flight') drawFlight(false);
    else if (state.phase === 'gameover') drawFlight(true);
    else drawLanding();
    ctx.restore();

    if (mode === 'entry') drawEntry();
    else if (mode === 'table') drawTable();
    else if (state.phase === 'gameover') {
      veil();
      banner(S.over, H * 0.3, 4, '#e8405a');
      banner(scoreText(), H * 0.3 + 44, 2, WHITE);
      if (blink()) banner(say('go'), H * 0.3 + 72, 1, WHITE);
    } else if (paused) {
      veil();
      banner(S.paused, H * 0.36, 4, YELLOW);
      banner(say('resume'), H * 0.36 + 42, 1, WHITE);
    }
    requestAnimationFrame(frame);
  }

  function build() {
    const size = G.fit(canvas);
    W = size.W; H = size.H;
    ctx.imageSmoothingEnabled = false;
    space = G.spaceCanvas(W, H);
    const rand = G.rng(2024);
    stars = [];
    for (let i = 0; i < W * H / 420; i++) stars.push({ x: rand() * W, y: Math.floor(rand() * H), layer: Math.floor(rand() * 3) });
    if (state) { state.w = W; state.h = H; return; }
    state = Game.createGame(level, W, H, { skipLaunch: joinAt > 0 });
    while (state.phase === 'flight' && state.flightT < joinAt) {    // fly the skipped part unharmed
      Game.step(state, {}, 1 / 60);
      state.player.hearts = Game.PLAYER.hearts; state.player.invuln = 0;
    }
    scroll = state.flightT;
  }

  // Keyboard and on-screen buttons both end up here, as key codes.
  function press(code, repeat) {
    if (mode === 'entry') {                         // every key belongs to the initials
      if (code === 'Backspace' || !repeat) { Scores.entryKey(entry, code); Sound.sfx('select'); }
      if (entry.done) confirmEntry();
      return;
    }
    if (repeat) return;
    if (code === 'KeyM') { toggleMute(); return; }
    keys[code] = true;
    if (code === 'Escape' && mode === 'play' && (state.phase === 'flight' || paused)) paused = !paused;
    if (code === 'Enter') onEnter();
  }
  function release(code) { keys[code] = false; }
  function toggleMute() {
    Sound.setMuted(!Sound.muted);
    muteBtn.classList.toggle('off', Sound.muted);
    try { localStorage.setItem('sf.mute', Sound.muted ? '1' : '0'); } catch (err) { /* storage unavailable */ }
  }
  function waiting() {                              // the game is waiting for a "go on"
    return mode === 'table' || (mode === 'play' && (state.phase === 'gameover' || state.phase === 'complete'));
  }

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYS.indexOf(e.code) < 0 && !(mode === 'entry' && /^Key[A-Z]$/.test(e.code))) return;
    e.preventDefault();
    Sound.unlock();
    setTouch(false);
    press(e.code, e.repeat);
  });
  window.addEventListener('keyup', function (e) { release(e.code); });

  // ---- on-screen buttons (an iPad without a keyboard) ------------------------
  const ui = document.getElementById('touch'), pad = document.getElementById('pad'), thumb = pad.querySelector('b');
  const fireBtn = document.getElementById('fire'), pauseBtn = document.getElementById('pause'), muteBtn = document.getElementById('mute');
  muteBtn.classList.toggle('off', Sound.muted);
  const PAD_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
  function setTouch(on) { touch = on; ui.hidden = !on; if (!on) steer(null); }

  let padPointer = null;
  function steer(e) {                               // e: the pointer on the pad, or null when it lifts
    let dirs = { left: false, right: false, up: false, down: false }, tx = 0, ty = 0;
    if (e) {
      const box = pad.getBoundingClientRect(), r = box.width / 2;
      const dx = e.clientX - (box.left + r), dy = e.clientY - (box.top + r), d = Math.hypot(dx, dy) || 1;
      dirs = window.SFTouch.padDirs(dx, dy, r);
      const k = Math.min(1, r * 0.62 / d);          // the thumb follows the finger, inside the ring
      tx = dx * k; ty = dy * k;
    }
    thumb.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px)';
    Object.keys(PAD_KEYS).forEach(function (k) {
      const code = PAD_KEYS[k];
      if (dirs[k] && !keys[code]) press(code, false);   // a fresh push: one step when picking initials
      if (dirs[k]) keys[code] = true; else release(code);
    });
  }
  pad.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    padPointer = e.pointerId;
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    steer(e);
  });
  pad.addEventListener('pointermove', function (e) { if (e.pointerId === padPointer) steer(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
    pad.addEventListener(type, function (e) { if (e.pointerId === padPointer) { padPointer = null; steer(null); } });
  });

  // Fire shoots while held; when the game is waiting for a "go on", it is that too.
  function hold(btn, down, up) {
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      btn.classList.add('on');
      down();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
      btn.addEventListener(type, function () { btn.classList.remove('on'); if (up) up(); });
    });
    btn.addEventListener('click', function (e) { e.preventDefault(); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  hold(fireBtn, function () { if (waiting()) press('Enter', false); else press('Space', false); },
    function () { release('Space'); release('Enter'); });
  hold(pauseBtn, function () { press('Escape', false); }, function () { release('Escape'); });
  hold(muteBtn, toggleMute);

  // The first finger on the screen brings the buttons up; a tap on the scene also means "go on".
  window.addEventListener('pointerdown', function (e) {
    Sound.unlock();
    if (e.pointerType !== 'touch') return;
    const first = !touch;
    setTouch(true);
    if (!first && e.target === canvas && waiting()) { press('Enter', false); release('Enter'); }
  });
  // iPad Safari only counts the end of a touch as permission to start sound
  ['pointerup', 'touchend', 'click'].forEach(function (type) { window.addEventListener(type, function () { Sound.unlock(); }); });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  if (window.matchMedia('(pointer: coarse)').matches) setTouch(true);

  window.addEventListener('blur', function () {
    Object.keys(keys).forEach(function (k) { keys[k] = false; });
    if (state.phase === 'flight') paused = true;
    Sound.pause(true);                              // nothing keeps playing behind another window
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) Sound.pause(true); });

  let pending = 0;
  function rebuild() { clearTimeout(pending); pending = setTimeout(build, 120); }
  window.addEventListener('resize', rebuild);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', rebuild);

  build();
  requestAnimationFrame(frame);
})();
