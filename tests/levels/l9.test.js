// Run: node --test tests/levels/l9.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, env, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l9.js');

const BOSS = 'mothership9';

// A bare flight with nothing scripted, to watch one thing at a time.
function arena() {
  Game.register(L);
  return Game.createGame(Object.assign({}, L, { spawns: [] }), W, H, { skipLaunch: true });
}
function run(s, seconds, each) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    Game.step(s, {}, DT);
    s.player.hearts = Game.PLAYER.hearts;
    if (each) each(s);
  }
}
// Volleys fired by one thing: [{ t, n }] (shots in the same instant are one volley).
function volleys(s, seconds, id, each) {
  const out = [];
  run(s, seconds, function () {
    const n = s.events.filter(e => e.type === 'enemyShot' && e.src === id).length;
    if (n) out.push({ t: s.flightT, n: n });
    if (each) each(s);
  });
  return out;
}
// A context that records every rectangle and the alpha it was drawn with.
function recorder() {
  const g = { rects: [], globalAlpha: 1, fillStyle: '' };
  g.fillRect = function (x, y, w, h) { g.rects.push({ x: x, y: y, w: w, h: h, a: g.globalAlpha, c: g.fillStyle }); };
  return g;
}

test('level 9 meets the level contract', () => checkLevel(L));

test('level 9 is the finale: Triton home to Earth with its own cast', () => {
  assert.strictEqual(L.number, 9);
  assert.strictEqual(L.from, 'NEPTUNE');
  assert.strictEqual(L.to, 'EARTH');
  assert.strictEqual(L.fromShort, 'NEPTUNE');
  assert.strictEqual(L.toShort, 'EARTH');
  assert.strictEqual(L.grace, 20, 'time for the boss fight');
  const names = Object.keys(L.types);
  assert.ok(names.every(k => /9$/.test(k)), 'every type name ends in 7');
  const aliens = names.filter(k => !L.types[k].hazard && !L.types[k].boss);
  assert.ok(aliens.length >= 4, 'at least four kinds of alien besides the boss');
  assert.ok(names.filter(k => L.types[k].hazard).length >= 2, 'at least two kinds of obstacle');
  assert.ok(L.spawns[0].t >= 3, 'a short breather to start');
  const hearts = L.spawns.filter(sp => sp.type === 'heart').map(sp => sp.t);
  assert.strictEqual(hearts.length, 3);
  [30, 58, 76].forEach((t, i) => assert.ok(Math.abs(hearts[i] - t) <= 2, 'heart near t=' + t));
});

test('one mothership arrives once, in the last quarter, with only a light escort after it', () => {
  const bosses = Object.keys(L.types).filter(k => L.types[k].boss);
  assert.deepStrictEqual(bosses, [BOSS]);
  const arrivals = L.spawns.filter(sp => sp.type === BOSS);
  assert.strictEqual(arrivals.length, 1);
  assert.ok(arrivals[0].t >= 76 && arrivals[0].t <= 84, 'arrives around t=80');
  const hearts = L.spawns.filter(sp => sp.type === 'heart');
  assert.ok(hearts[2].t < arrivals[0].t, 'the last heart comes just before it');
  const after = L.spawns.filter(sp => sp.t > arrivals[0].t && sp.type !== 'heart');
  assert.ok(after.length >= 4 && after.length <= 16, 'light escort during the boss fight: ' + after.length);
  assert.ok(L.types[BOSS].hp >= 40 && L.types[BOSS].w >= 56 && L.types[BOSS].h >= 40, 'big and tough');
});

test('the mothership parks on the right, bobbing, and attacks differently as its hp drops', () => {
  const full = L.types[BOSS].hp;
  function fight(hp) {
    const s = arena();
    const e = Game.place(s, BOSS, W + 20 + L.types[BOSS].w / 2, H / 2);
    run(s, 4);                                             // flies in
    assert.ok(Math.abs(e.x - 0.8 * W) <= 12, 'parked at about 0.8 of the width, x=' + e.x.toFixed(0));
    e.hp = hp;
    let lo = Infinity, hi = -Infinity, escorts = 0, left = Infinity, right = -Infinity;
    const v = volleys(s, 9, e.id, function () {
      lo = Math.min(lo, e.y); hi = Math.max(hi, e.y); left = Math.min(left, e.x); right = Math.max(right, e.x);
      escorts = Math.max(escorts, s.enemies.length - 1);
      s.enemies.forEach(function (x) { if (x !== e) x.x -= 400 * DT; });   // sweep escorts away quickly
    });
    assert.ok(hi - lo >= 40, 'bobs up and down');
    assert.ok(lo - L.types[BOSS].h / 2 >= Game.api.TOP && hi + L.types[BOSS].h / 2 <= H - Game.api.BOTTOM, 'stays in the playfield');
    assert.ok(right - left <= 12, 'holds its station');
    const gaps = v.slice(1).map((x, i) => x.t - v[i].t);
    return { n: v.map(x => x.n), size: Math.max.apply(null, v.map(x => x.n)), gap: Math.min.apply(null, gaps),
      mean: gaps.reduce((a, b) => a + b, 0) / gaps.length, escorts: escorts, count: v.length };
  }
  const p1 = fight(full), p2 = fight(Math.floor(full * 0.5)), p3 = fight(Math.floor(full * 0.2));
  assert.ok(p1.count >= 4 && p1.size <= 2, 'phase 1: aimed shots');
  assert.ok(p2.size >= 4, 'phase 2: fans of shots');
  assert.ok(p3.mean < p2.mean - 0.2 && p3.mean < p1.mean - 0.2, 'phase 3: faster volleys');
  assert.strictEqual(p1.escorts, 0, 'no escorts launched in phase 1');
  assert.strictEqual(p2.escorts, 0, 'no escorts launched in phase 2');
  assert.ok(p3.escorts >= 1, 'phase 3 launches escorts');
  for (const p of [p1, p2, p3]) assert.ok(p.gap >= 0.9 - 0.02, 'refire gap ' + p.gap.toFixed(2));
});

test('the mothership leaves by itself off the left edge, so the level always ends', () => {
  const s = arena();
  const e = Game.place(s, BOSS, W + 20 + L.types[BOSS].w / 2, H / 2);
  let gone = 0, lastX = e.x, shotsWhileLeaving = 0;
  run(s, 30, function () {
    s.player.y = 0;                                        // out of its way: ramming wrecks anything
    if (s.enemies.indexOf(e) >= 0) {
      lastX = e.x;
      if (e.x < 0.7 * W) shotsWhileLeaving += s.events.filter(x => x.type === 'enemyShot' && x.src === e.id).length;
    } else if (!gone) gone = s.flightT;
    assert.ok(s.enemies.length <= 1, 'an unhurt mothership launches nothing');
  });
  assert.ok(gone > 0, 'it is gone');
  assert.ok(gone >= 18 && gone <= 27, 'after about 18 seconds on station, left at ' + gone.toFixed(1));
  assert.ok(lastX < -40, 'off the left edge, last seen at x=' + lastX.toFixed(0));
  assert.strictEqual(shotsWhileLeaving, 0, 'holds fire while it retreats');
  const arrive = L.spawns.find(sp => sp.type === BOSS).t;
  assert.ok(arrive + gone < L.duration + L.grace - 2, 'gone before the grace period runs out');
});

test('every kind moves in its own way, leaves the screen, and no one refires faster than 0.9s', () => {
  const tracks = {};
  for (const k of Object.keys(L.types)) {
    for (const yf of [0.2, 0.8]) {
      const s = arena();
      s.player.y = H / 2;
      const e = Game.place(s, k, W + 20 + L.types[k].w / 2, Game.api.TOP + 8 + yf * (H - Game.api.TOP - Game.api.BOTTOM - 16));
      const last = new Map(); let minGap = Infinity, alive = 0, fastest = 0; const track = [];
      run(s, 34, function () {
        if (s.enemies.indexOf(e) >= 0) {
          alive = s.flightT;
          if (track.length < 240) track.push(Math.round(e.x) + ',' + Math.round(e.y));
        }
        s.events.forEach(function (ev) {
          if (ev.type !== 'enemyShot') return;
          fastest = Math.max(fastest, Math.hypot(ev.vx, ev.vy));
          if (last.has(ev.src) && s.flightT - last.get(ev.src) > 0.01) minGap = Math.min(minGap, s.flightT - last.get(ev.src));
          last.set(ev.src, s.flightT);
        });
        assert.ok(s.enemies.length <= 6, k + ' does not flood the screen');
      });
      assert.ok(minGap >= 0.9 - 0.02, k + ' refire gap ' + minGap.toFixed(2));
      assert.ok(fastest <= 175.5, k + ' shot speed ' + fastest.toFixed(0));
      assert.ok(alive < 30, k + ' leaves the screen by itself (still there at ' + alive.toFixed(1) + ')');
      assert.strictEqual(s.enemies.length, 0, k + ' leaves nothing behind');
      if (yf === 0.2) tracks[k] = track.join(' ');
    }
  }
  const names = Object.keys(tracks);
  assert.strictEqual(new Set(names.map(k => tracks[k])).size, names.length, 'no two kinds fly the same path');
});

test('bombers lay mines, flankers loop back, gunships fire fans of three', () => {
  // bomber: drops a few mines, which are obstacles
  let s = arena();
  Game.place(s, 'bomber9', W + 34, 70);
  let mines = 0;
  run(s, 12, function () { mines = Math.max(mines, s.enemies.filter(e => e.type === 'mine9').length); });
  assert.ok(mines >= 2 && mines <= 4, 'a bomber drops a few mines: ' + mines);
  assert.strictEqual(L.types.mine9.hazard, true);
  // flanker: goes left, comes back to the right, then leaves to the left
  s = arena();
  const f = Game.place(s, 'flanker9', W + 30, 60);
  let minX = Infinity, backTo = -Infinity, turned = false;
  run(s, 14, function () {
    if (s.enemies.indexOf(f) < 0) return;
    if (f.x < minX) { minX = f.x; if (!turned) backTo = -Infinity; }
    if (f.x > minX + 60) turned = true;
    if (turned) backTo = Math.max(backTo, f.x);
  });
  assert.ok(turned && backTo > minX + 120, 'the flanker loops behind and returns');
  assert.strictEqual(s.enemies.length, 0, 'then leaves');
  // gunship: three shots at once
  s = arena();
  const g = Game.place(s, 'gunship9', W + 35, 130);
  const v = volleys(s, 8, g.id);
  assert.ok(v.length >= 2 && v.every(x => x.n === 3), 'fans of three');
});

test('the script always leaves the rocket a way through', () => {
  // things arriving within 0.7s of each other never wall off the playfield
  const field = H - Game.api.TOP - Game.api.BOTTOM;
  const real = L.spawns.filter(sp => sp.type !== 'heart');
  real.forEach(function (a) {
    const group = real.filter(b => b.t >= a.t && b.t < a.t + 0.7);
    const spans = group.map(function (b) {
      const y = 8 + b.y * (field - 16), h = L.types[b.type].h / 2 + 4;
      return [y - h, y + h];
    }).sort((p, q) => p[0] - q[0]);
    let free = 0, edge = 0;
    spans.forEach(function (sp) { free = Math.max(free, sp[0] - edge); edge = Math.max(edge, sp[1]); });
    free = Math.max(free, field - edge);
    assert.ok(free >= 44, 'a gap of ' + free.toFixed(0) + 'px at t=' + a.t);
  });
});

test('the backdrop runs the planets past in reverse and ends at Earth', () => {
  const seen = [];
  for (let t = 0; t <= L.duration; t += 0.5) {
    const g = recorder(), now = [];
    L.scene.backdrop(g, env({ t: t, duration: L.duration, drawPlanet: function (name, r, cx) {
      if (cx + r * 2.1 > 0 && cx - r * 2.1 < W) now.push(name);
    } }));
    assert.ok(now.length <= 2, 'at most two planets on screen at t=' + t + ': ' + now);
    assert.ok(g.rects.length <= 400);
    assert.strictEqual(g.globalAlpha, 1, 'alpha is reset');
    now.forEach(function (p) { if (seen.indexOf(p) < 0) seen.push(p); });
    if (t === 0) assert.deepStrictEqual(now, ['NEPTUNE'], 'Neptune falls behind at the start');
    if (t === L.duration) assert.ok(now.indexOf('EARTH') >= 0, 'Earth ahead at the end');
  }
  assert.deepStrictEqual(seen.filter(p => p !== 'MOON'), ['NEPTUNE', 'URANUS', 'SATURN', 'JUPITER', 'MARS', 'EARTH']);
  assert.ok(seen.indexOf('MOON') >= 5, 'the Moon shows up with Earth');
});

test('the landing site is the launch pad from level 1, with a welcome party', () => {
  const L1 = require('../../public/levels/l1.js');
  for (const size of [[400, 230], [480, 270], [700, 560]]) {
    const w = size[0], h = size[1], gy = h - 46;
    const e = { W: w, H: h, gy: gy, cam: 0, clock: 3.3, lifted: true, drawPlanet: function () {} };
    const home = recorder(), pad = recorder();
    L.scene.ground(home, e);
    L1.scene.origin(pad, e);
    assert.ok(home.rects.length >= 12 && home.rects.length <= 500, 'rectangles at ' + w + ': ' + home.rects.length);
    assert.strictEqual(home.globalAlpha, 1, 'alpha is reset');
    // everything level 1 draws for the pad is here too: same sky, ground, pad and tower
    const key = r => [r.x, r.y, r.w, r.h, r.c].join('/');
    const mine = new Set(home.rects.map(key));
    pad.rects.forEach(r => assert.ok(mine.has(key(r)), 'the launch pad scene is missing ' + key(r)));
    // the welcome: plenty more going on, on both sides, but nothing over the pad
    assert.ok(home.rects.length >= pad.rects.length + 80, 'a crowd, flags and fireworks');
    const extra = home.rects.filter(r => r.w < w && r.y + r.h <= gy - 4);
    assert.ok(extra.some(r => r.x + r.w < w / 2 - 40) && extra.some(r => r.x > w / 2 + 40), 'both sides');
    const padRects = new Set(pad.rects.map(key));
    home.rects.filter(r => !padRects.has(key(r)) && r.w < w).forEach(function (r) {
      assert.ok(r.x + r.w <= w / 2 - 20 || r.x >= w / 2 + 20, 'the landing column stays clear: ' + key(r));
      assert.ok(r.x >= 0 && r.x + r.w <= w, 'on screen: ' + key(r));
    });
    // it moves with the clock, and the same clock draws the same picture
    const again = recorder(), later = recorder();
    L.scene.ground(again, e);
    L.scene.ground(later, Object.assign({}, e, { clock: 3.55 }));
    assert.deepStrictEqual(again.rects, home.rects, 'deterministic');
    assert.notDeepStrictEqual(later.rects, home.rects, 'animated');
  }
  // high above the pad there is no ground to draw, and it must not throw
  const far = recorder();
  L.scene.ground(far, { W: W, H: H, gy: H - 46 + 600, cam: 600, clock: 1, lifted: true, drawPlanet: function () {} });
  assert.ok(far.rects.length <= 500);
  assert.strictEqual(far.globalAlpha, 1);
});
