// Run: node --test tests/levels/l7.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l7.js');

// One thing of `type` on an otherwise empty level-5 flight, player parked at (px, py).
function lone(type, yFrac, px, py) {
  Game.register(L);
  const s = Game.createGame(Object.assign({}, L, { spawns: [] }), W, H, { skipLaunch: true });
  if (px !== undefined) { s.player.x = px; s.player.y = py; }
  const e = Game.spawn(s, type, yFrac);
  return { s: s, e: e };
}
// Step with no input; returns the flight times at which entity e fired a volley.
function run(s, e, seconds, each) {
  const volleys = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    Game.step(s, {}, DT);
    s.player.hearts = Game.PLAYER.hearts;
    const shots = s.events.filter(ev => ev.type === 'enemyShot' && ev.src === e.id);
    if (shots.length) volleys.push({ t: s.flightT, shots: shots });
    if (each) each(i);
  }
  return volleys;
}

test('level 7 meets the level contract', () => checkLevel(L));

test('level 7 is the cold road from Titan to Miranda, with a cast of its own', () => {
  assert.strictEqual(L.number, 7);
  assert.strictEqual(L.from, 'SATURN');
  assert.strictEqual(L.to, 'URANUS');
  assert.strictEqual(L.fromShort, 'SATURN');
  assert.strictEqual(L.toShort, 'URANUS');
  assert.match(L.title, /URANUS/);
  for (const k of Object.keys(L.types)) assert.match(k, /7$/, k + ' is named for level 7');
  // one new thing at a time: each type's first arrival is at least 2 s after the previous new type's
  const first = {};
  L.spawns.forEach(sp => { if (sp.type !== 'heart' && !(sp.type in first)) first[sp.type] = sp.t; });
  const debuts = Object.values(first).sort((a, b) => a - b);
  for (let i = 1; i < debuts.length; i++) assert.ok(debuts[i] - debuts[i - 1] >= 2, 'debuts ' + debuts);
  assert.ok(L.spawns.filter(sp => sp.t < 9).every(sp => sp.type === 'flake7'), 'opens with harmless snowflakes');
});

test('the frost wraith blinks between lanes, but never onto the rocket', () => {
  const { s, e } = lone('wraith7', 0.5, 200, 135);
  let jumps = 0, last = e.y, lanes = new Set(), closest = Infinity;
  run(s, e, 9, () => {
    if (!s.enemies.includes(e)) return;
    if (Math.abs(e.y - last) > 20) { jumps++; closest = Math.min(closest, Math.hypot(e.x - s.player.x, e.y - s.player.y)); }
    last = e.y; lanes.add(Math.round(e.y));
    assert.ok(e.y >= Game.api.TOP + 10 && e.y <= H - Game.api.BOTTOM - 10, 'stays on the playfield');
  });
  assert.ok(jumps >= 4, 'blinked ' + jumps + ' times');
  assert.ok(lanes.size >= 3, 'visits at least three lanes');
  assert.ok(closest > 30, 'never lands on top of the rocket (' + closest.toFixed(0) + ')');
});

test('the ice cannon parks and fires 3-shot fans, at most every 1.3 s', () => {
  const { s, e } = lone('cannon7', 0.5);
  const v = run(s, e, 9);
  assert.ok(v.length >= 3, 'fired ' + v.length + ' volleys');
  for (const f of v) {
    assert.strictEqual(f.shots.length, 3, 'a fan of three');
    assert.ok(f.shots.every(b => b.vx < 0 && Math.hypot(b.vx, b.vy) <= 145));
    assert.strictEqual(new Set(f.shots.map(b => Math.sign(Math.round(b.vy)))).size, 3, 'up, level and down');
  }
  for (let i = 1; i < v.length; i++) assert.ok(v[i].t - v[i - 1].t >= 1.3, 'refire gap');
  assert.ok(e.x > W * 0.5 && e.x < W, 'holds station on the right while it fires');
});

test('the frozen mine sleeps until the rocket is near, then bursts in a slow ring', () => {
  const far = lone('mine7', 0.9, 60, 40);
  assert.strictEqual(run(far.s, far.e, 14).length, 0, 'silent when the rocket keeps away');
  const near = lone('mine7', 0.5, 200, 110);
  const v = run(near.s, near.e, 14);
  assert.ok(v.length >= 1, 'bursts');
  assert.ok(v[0].shots.length >= 5, 'a ring of shots');
  assert.ok(v[0].shots.every(b => Math.hypot(b.vx, b.vy) <= 90), 'slow shots');
  for (let i = 1; i < v.length; i++) assert.ok(v[i].t - v[i - 1].t >= 1.3, 'refire gap');
});

test('the roller zigzags vertically and the comet arcs fast; both leave the left edge', () => {
  const r = lone('roller7', 0.5);
  let turns = 0, dir = 0, py = r.e.y;
  run(r.s, r.e, 4, () => { const d = Math.sign(r.e.y - py); if (d && dir && d !== dir) turns++; if (d) dir = d; py = r.e.y; });
  assert.ok(turns >= 2, 'turned ' + turns + ' times');
  const c = lone('comet7', 0.2);
  const y0 = c.e.y; let far = 0, vmax = 0, px = c.e.x;
  run(c.s, c.e, 5, () => { far = Math.max(far, Math.abs(c.e.y - y0)); vmax = Math.max(vmax, (px - c.e.x) / DT); px = c.e.x; });
  assert.ok(far > 30, 'arcs across (' + far.toFixed(0) + ')');
  assert.ok(vmax > 120 && vmax <= 155.5, 'fast but fair (' + vmax.toFixed(0) + ')');
  assert.ok(!c.s.enemies.includes(c.e), 'gone off the left edge');
});
