// Shared checks every level module must pass. Used by tests/levels/lN.test.js.
const assert = require('node:assert');
const SF = require('../public/sprites.js');
const Game = require('../public/game.js');

// Difficulty bands by level number: the journey gets steadily harder.
//   spawns: [min, max] scripted arrivals (hearts not counted)   fireGap: fastest allowed refire, seconds
//   shotSpeed: fastest allowed enemy shot, px/s                 maxHp: toughest non-boss target
const BANDS = {
  1: { duration: 60, spawns: [24, 28], fireGap: Infinity, shotSpeed: 0, maxHp: 3, hearts: [1, 1] },
  2: { duration: 62, spawns: [30, 33], fireGap: Infinity, shotSpeed: 0, maxHp: 3, hearts: [1, 1] },
  3: { duration: 66, spawns: [36, 39], fireGap: 2.6, shotSpeed: 85, maxHp: 4, hearts: [1, 1] },
  4: { duration: 70, spawns: [40, 46], fireGap: 2.0, shotSpeed: 100, maxHp: 4, hearts: [1, 1] },
  5: { duration: 75, spawns: [52, 60], fireGap: 1.7, shotSpeed: 115, maxHp: 5, hearts: [1, 2] },
  6: { duration: 80, spawns: [66, 74], fireGap: 1.5, shotSpeed: 130, maxHp: 6, hearts: [1, 2] },
  7: { duration: 85, spawns: [80, 90], fireGap: 1.3, shotSpeed: 145, maxHp: 7, hearts: [2, 2] },
  8: { duration: 90, spawns: [96, 108], fireGap: 1.1, shotSpeed: 160, maxHp: 8, hearts: [2, 3] },
  9: { duration: 100, spawns: [120, 135], fireGap: 0.9, shotSpeed: 175, maxHp: 9, hearts: [3, 3] },
};

const W = 480, H = 270, DT = 1 / 60;

// A canvas context stand-in that accepts any call and counts the rectangles drawn.
function fakeCtx() {
  const counts = { fillRect: 0 };
  const target = {};
  const ctx = new Proxy(target, {
    get(t, k) {
      if (k === 'counts') return counts;
      if (k in t) return t[k];
      return function () { if (k === 'fillRect') counts.fillRect++; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}

function env(extra) {
  return Object.assign({ W: W, H: H, clock: 3.3, drawPlanet: function () {} }, extra);
}

function simulate(def, input, seconds) {
  const s = Game.createGame(def, W, H, { skipLaunch: true });
  let shots = 0, fastest = 0, peak = 0;
  const lastFire = new Map(); let minGap = Infinity;
  for (let i = 0; i < Math.round(seconds / DT) && s.phase === 'flight'; i++) {
    Game.step(s, input, DT);
    s.player.hearts = Game.PLAYER.hearts;            // keep flying so the whole script is exercised
    peak = Math.max(peak, s.enemies.length);
    s.events.forEach(function (e) {
      if (e.type !== 'enemyShot') return;
      shots++;
      fastest = Math.max(fastest, Math.hypot(e.vx, e.vy));
      if (lastFire.has(e.src) && s.flightT - lastFire.get(e.src) > 0.25) minGap = Math.min(minGap, s.flightT - lastFire.get(e.src));
      lastFire.set(e.src, s.flightT);
    });
    s.enemies.forEach(function (e) {
      assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), def.number + ': ' + e.type + ' position is finite');
    });
  }
  return { s: s, shots: shots, fastest: fastest, minGap: minGap, peak: peak };
}

function checkLevel(def) {
  const n = def.number, B = BANDS[n];
  assert.ok(B, 'level number 1..9');
  Game.register(def);

  // ---- identity and text
  for (const k of ['from', 'to', 'title', 'fromShort', 'toShort', 'go', 'reached']) {
    assert.strictEqual(typeof def[k], 'string', k);
    for (const ch of def[k]) assert.ok(SF.FONT[ch], 'no glyph for "' + ch + '" in ' + k);
  }
  assert.ok(def.fromShort.length <= 7 && def.toShort.length <= 7, 'meter labels are at most 7 letters');
  assert.ok(def.title.length <= 26 && def.go.length <= 30 && def.reached.length <= 30, 'banners fit the screen');
  assert.match(def.shot, /^#[0-9a-f]{6}$/, 'enemy shot colour');
  assert.strictEqual(def.duration, B.duration, 'duration');

  // ---- types and sprites
  const names = Object.keys(def.types);
  const aliens = names.filter(k => !def.types[k].hazard), hazards = names.filter(k => def.types[k].hazard);
  assert.ok(aliens.length >= (n === 1 ? 2 : 3), 'at least three kinds of alien');
  assert.ok(hazards.length >= 2, 'at least two kinds of obstacle');
  for (const k of names) {
    const T = def.types[k], sp = def.sprites[k];
    assert.match(k, /^[a-z][a-zA-Z0-9]*$/, k);
    assert.strictEqual(typeof T.move, 'function', k + '.move');
    assert.strictEqual(typeof T.hazard, 'boolean', k + '.hazard');
    const boss = !!T.boss;
    if (boss) assert.strictEqual(n, 9, 'only the last level has a boss');
    assert.ok(Number.isInteger(T.hp) && T.hp >= 1 && T.hp <= (boss ? 60 : B.maxHp), k + ' hp ' + T.hp);
    assert.ok(T.score >= 25 && T.score <= (boss ? 5000 : 1000) && T.score % 25 === 0, k + ' score');
    assert.ok(T.w >= 8 && T.w <= (boss ? 72 : 40) && T.h >= 6 && T.h <= (boss ? 56 : 32), k + ' size');
    assert.ok(sp, 'sprite for ' + k);
    assert.strictEqual(sp.rows[0].length, T.w, k + ' sprite width is its hitbox');
    assert.strictEqual(sp.rows.length, T.h, k + ' sprite height is its hitbox');
    for (const rows of [sp.rows, sp.alt || []]) {
      if (rows.length) assert.strictEqual(rows.length, T.h, k + ' frame height');
      for (const row of rows) {
        assert.strictEqual(row.length, T.w, k + ' ragged row');
        for (const ch of row) assert.ok(ch === '.' || (ch !== 'K' && /^#[0-9a-fA-F]{6}$/.test(sp.palette[ch])), k + ' palette key ' + ch);
      }
    }
    const filled = sp.rows.join('').replace(/\./g, '').length;
    assert.ok(filled >= 0.35 * T.w * T.h, k + ' sprite fills its hitbox (no big empty margins)');
    assert.ok(Object.keys(sp.palette).length >= 3, k + ' uses at least three colours');
  }
  assert.deepStrictEqual(Object.keys(def.sprites).sort(), names.slice().sort(), 'one sprite per type');

  // ---- the script
  const real = def.spawns.filter(sp => sp.type !== 'heart'), hearts = def.spawns.length - real.length;
  assert.ok(real.length >= B.spawns[0] && real.length <= B.spawns[1], 'spawn count ' + real.length + ' in ' + B.spawns);
  assert.ok(hearts >= B.hearts[0] && hearts <= B.hearts[1], 'heart pickups ' + hearts + ' in ' + B.hearts);
  def.spawns.forEach((sp, i) => {
    assert.ok(sp.type === 'heart' || def.types[sp.type], 'spawn of a type from another level: ' + sp.type);
    assert.ok(sp.y >= 0 && sp.y <= 1 && sp.t >= 2 && sp.t < def.duration - 3, 'spawn in range');
    if (i) assert.ok(sp.t >= def.spawns[i - 1].t, 'sorted by time');
  });
  const used = new Set(real.map(sp => sp.type));
  for (const k of names) assert.ok(used.has(k), k + ' never appears');
  // it ramps: the second half is busier than the first, and it opens with a breather
  const half = real.filter(sp => sp.t < def.duration / 2).length;
  assert.ok(half < real.length - half, 'second half is busier than the first');
  assert.ok(real.filter(sp => sp.t < 8).length <= 2 + n, 'gentle opening');
  for (let t = 0; t < def.duration; t += 1) {       // never a wall: bounded arrivals in any 3 seconds
    const c = real.filter(sp => sp.t >= t && sp.t < t + 3).length;
    assert.ok(c <= 5 + n, 'too many arrivals (' + c + ') in the 3s from ' + t);
  }
  if (def.grace !== undefined) assert.ok(def.grace >= 4 && def.grace <= 25, 'grace');

  // ---- behaviour: deterministic, bounded, and it ends
  const random = Math.random;
  Math.random = function () { throw new Error('level rules must not use Math.random'); };
  let a, b, c;
  try {
    const span = def.duration + (def.grace || Game.CLEAR_GRACE) + 1;
    a = simulate(def, { fire: true }, span);
    b = simulate(def, { fire: true }, span);
    c = simulate(def, { up: true }, span);          // hiding in the corner, never firing
  } finally { Math.random = random; }
  assert.strictEqual(a.s.score, b.s.score, 'two identical runs score the same');
  assert.strictEqual(a.s.phase, 'landing', 'the flight ends once the script is done');
  assert.strictEqual(c.s.phase, 'landing', 'the flight ends even if nothing is shot');
  assert.ok(c.peak <= 40, 'at most 40 things on screen (' + c.peak + ')');
  for (const r of [a, c]) {
    assert.ok(r.fastest <= B.shotSpeed + 0.5, 'enemy shot speed ' + r.fastest.toFixed(0) + ' over ' + B.shotSpeed);
    assert.ok(r.minGap >= B.fireGap - 0.02, 'refire gap ' + r.minGap.toFixed(2) + 's under ' + B.fireGap);
  }
  if (B.shotSpeed === 0) assert.strictEqual(c.shots, 0, 'nothing shoots back on the first two levels');
  else assert.ok(c.shots > 0, 'something shoots back');

  // ---- scenery: runs against a plain 2D context and stays cheap
  for (const fn of ['backdrop', 'ground']) assert.strictEqual(typeof def.scene[fn], 'function', 'scene.' + fn);
  for (const t of [0, def.duration * 0.5, def.duration]) {
    const g = fakeCtx();
    def.scene.backdrop(g, env({ t: t, duration: def.duration }));
    assert.ok(g.counts.fillRect <= 400, 'backdrop draws at most 400 rectangles');
  }
  for (const cam of [0, 120, 600]) {
    const g = fakeCtx();
    def.scene.ground(g, env({ gy: H - 46 + cam, cam: cam }));
    assert.ok(g.counts.fillRect <= 500, 'ground draws at most 500 rectangles');
    if (!cam) assert.ok(g.counts.fillRect >= 12, 'ground is more than a flat strip');
  }
}

module.exports = { BANDS: BANDS, checkLevel: checkLevel, simulate: simulate, fakeCtx: fakeCtx, env: env, W: W, H: H, DT: DT };
