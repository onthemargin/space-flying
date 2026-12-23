// Run: node --test tests/levels/l6.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, fakeCtx, env, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l6.js');

// Fly one thing of `type` alone for `seconds`; the player sits still and never fires.
function solo(type, yFrac, seconds, each) {
  Game.register(L);
  const s = Game.createGame(Object.assign({}, L, { spawns: [], duration: 999 }), W, H, { skipLaunch: true });
  const e = Game.spawn(s, type, yFrac);
  const shots = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const before = { x: e.x, y: e.y };
    Game.step(s, {}, DT);
    s.player.hearts = Game.PLAYER.hearts;
    s.events.forEach(ev => { if (ev.type === 'enemyShot') shots.push(Object.assign({ t: s.flightT }, ev)); });
    if (each) each(e, before, s);
  }
  return { s: s, e: e, shots: shots };
}

test('level 6 meets the level contract', () => checkLevel(L));

test('level 6 is Europa to Titan with its own cast, one new thing at a time', () => {
  assert.strictEqual(L.number, 6);
  assert.strictEqual(L.from, 'JUPITER');
  assert.strictEqual(L.to, 'SATURN');
  assert.strictEqual(L.fromShort, 'JUPITER');
  assert.strictEqual(L.toShort, 'SATURN');
  const names = Object.keys(L.types);
  assert.ok(names.every(k => /6$/.test(k)), 'every type name ends in 4: ' + names);
  assert.deepStrictEqual(names.slice().sort(), ['boulder6', 'diver6', 'jelly6', 'ringer6', 'shard6', 'turret6']);
  assert.ok(L.spawns[0].t >= 3, 'a moment to settle in');
  // each type's first appearance is at least 4 s after the previous type's
  const first = names.map(k => L.spawns.find(sp => sp.type === k).t).sort((a, b) => a - b);
  for (let i = 1; i < first.length; i++) assert.ok(first[i] - first[i - 1] >= 4, 'debuts are spaced out: ' + first);
  assert.ok(first[first.length - 1] <= 42, 'the whole cast has appeared by the midpoint');
});

test('nothing outruns the player horizontally by much, and everything keeps to the playfield', () => {
  for (const k of Object.keys(L.types)) {
    for (const y of [0, 0.5, 1]) {
      solo(k, y, 12, (e, before) => {
        assert.ok(Math.abs(e.x - before.x) / DT <= 140.5, k + ' horizontal speed ' + (Math.abs(e.x - before.x) / DT).toFixed(1));
        if (e.x > 0 && e.x < W) assert.ok(e.y > 0 && e.y < H, k + ' on screen at y ' + e.y.toFixed(1));
      });
    }
  }
});

test('ringer6 surfs in loops: it doubles back to the right and circles its lane', () => {
  let back = 0, lo = Infinity, hi = -Infinity;
  const r = solo('ringer6', 0.5, 6, (e, before) => {
    if (e.x > before.x) back++;
    lo = Math.min(lo, e.y); hi = Math.max(hi, e.y);
  });
  assert.ok(back > 20, 'moves right during part of each loop');
  assert.ok(hi - lo >= 36 && hi - lo <= 60, 'loop height ' + (hi - lo));
  assert.strictEqual(r.shots.length, 0, 'ringers do not shoot');
});

test('turret6 fires a two-shot spread, one volley every 2 s or slower', () => {
  const r = solo('turret6', 0.3, 9);
  assert.ok(r.shots.length >= 4, 'it fires');
  assert.strictEqual(r.shots.length % 2, 0);
  for (let i = 0; i < r.shots.length; i += 2) {
    const a = r.shots[i], b = r.shots[i + 1];
    assert.strictEqual(a.t, b.t, 'both shots of a volley leave together');
    assert.ok(a.vx < 0 && b.vx < 0 && Math.abs(a.vy - b.vy) > 20, 'the pair fans out');
    assert.ok(Math.hypot(a.vx, a.vy) <= 130.5 && Math.hypot(b.vx, b.vy) <= 130.5);
    if (i) assert.ok(a.t - r.shots[i - 1].t >= 2, 'gap ' + (a.t - r.shots[i - 1].t).toFixed(2));
  }
});

test('diver6 flies in, hangs for a moment, then dashes at where the player was', () => {
  let paused = 0, firstPause = -1, dashY = null;
  const r = solo('diver6', 0.05, 5, (e, before, s) => {
    if (!s.enemies.includes(e)) return;             // gone off the left edge
    const still = Math.abs(e.x - before.x) < 1e-9;
    if (still) { paused++; if (firstPause < 0) firstPause = s.flightT; }
    else if (paused && dashY === null) dashY = e.y;
  });
  assert.ok(firstPause > 0.3, 'it flies in first');
  assert.ok(paused * DT >= 0.5 && paused * DT <= 1.2, 'pause of ' + (paused * DT).toFixed(2) + 's');
  assert.ok(!r.s.enemies.includes(r.e), 'it is gone: rammed the player or left the screen');
  assert.ok(r.e.y > dashY + 10, 'the dash heads down toward the player from the top lane');
  assert.strictEqual(r.shots.length, 0);
});

test('jelly6 pulses forward and spits one aimed shot at most every 2.4 s', () => {
  const speeds = [];
  const r = solo('jelly6', 0.5, 9, (e, before) => speeds.push((before.x - e.x) / DT));
  assert.ok(Math.max.apply(null, speeds) > 2 * Math.min.apply(null, speeds), 'speed pulses');
  assert.ok(Math.min.apply(null, speeds) > 0, 'always drifts left');
  assert.ok(r.shots.length >= 2);
  for (let i = 1; i < r.shots.length; i++) assert.ok(r.shots[i].t - r.shots[i - 1].t >= 2.4);
});

test('shard6 streams diagonally toward the middle lane; boulder6 is slow and tough', () => {
  const top = solo('shard6', 0.1, 1.5), bottom = solo('shard6', 0.9, 1.5);
  assert.ok(top.e.y > top.e.y0 + 20, 'from the top it slants down');
  assert.ok(bottom.e.y < bottom.e.y0 - 20, 'from the bottom it slants up');
  assert.ok(L.types.shard6.hazard && L.types.boulder6.hazard);
  assert.ok(L.types.boulder6.hp >= 4);
  const b = solo('boulder6', 0.5, 2);
  assert.ok(W + 31 - b.e.x < 2 * 60, 'boulders lumber');
});

test('scenery: Titan haze fades with altitude and leaves the rocket spot clear', () => {
  for (const size of [[400, 230], [700, 560]]) {
    const rects = [];
    const g = fakeCtx();
    g.fillRect = function (x, y, w, h) { rects.push([x, y, w, h]); };
    const gy = size[1] - 46;
    L.scene.ground(g, env({ W: size[0], H: size[1], gy: gy, cam: 0 }));
    assert.strictEqual(g.globalAlpha, 1, 'alpha reset');
    assert.ok(rects.length >= 12 && rects.length <= 500, 'rects ' + rects.length);
    const mid = size[0] / 2;
    const tall = rects.filter(r => r[3] < 100 && r[1] < gy - 6 && r[1] + r[3] > gy - 30 && r[0] < mid + 20 && r[0] + r[2] > mid - 20 && r[2] < size[0] * 0.9);
    assert.strictEqual(tall.length, 0, 'nothing tall where the rocket stands');
  }
  const planets = [];
  const g = fakeCtx();
  L.scene.backdrop(g, env({ t: 70, duration: 80, drawPlanet: function (n) { planets.push(n); } }));
  assert.ok(planets.includes('SATURN'), 'Saturn looms near the end');
  assert.strictEqual(g.globalAlpha, 1);
  const early = [];
  L.scene.backdrop(fakeCtx(), env({ t: 1, duration: 80, drawPlanet: function (n) { early.push(n); } }));
  assert.deepStrictEqual(early, ['JUPITER']);
});
