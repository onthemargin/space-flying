// Run: node --test tests/levels/l3.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, fakeCtx, env, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l3.js');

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
const shotsIn = s => s.events.filter(e => e.type === 'enemyShot');

test('level 3 meets the level contract', () => checkLevel(L));

test('level 3 is Venus to the Moon with its own gentle cast', () => {
  assert.strictEqual(L.number, 3);
  assert.strictEqual(L.from, 'VENUS');
  assert.strictEqual(L.to, 'THE MOON');
  assert.strictEqual(L.fromShort, 'VENUS');
  assert.strictEqual(L.toShort, 'MOON');
  assert.strictEqual(L.title, 'VENUS TO THE MOON');
  assert.strictEqual(L.reached, 'YOU REACHED THE MOON');
  const names = Object.keys(L.types);
  assert.ok(names.every(k => /3$/.test(k)), 'every type name ends in 3');
  assert.ok(names.filter(k => !L.types[k].hazard).length >= 3, 'three aliens');
  assert.ok(names.filter(k => L.types[k].hazard).length >= 2, 'two obstacles');
  assert.ok(names.every(k => L.types[k].hp <= 3), 'nothing tougher than 3 hits');

  // the script: calm opening, newcomers one at a time, never a crowd, a heart near t=40
  const real = L.spawns.filter(sp => sp.type !== 'heart');
  assert.ok(L.spawns[0].t >= 3 && L.spawns[0].t <= 4 && L.spawns[1].t - L.spawns[0].t >= 2.5, 'opens with one visitor');
  const first = names.map(k => L.spawns.find(sp => sp.type === k).t).sort((a, b) => a - b);
  for (let i = 1; i < first.length; i++) assert.ok(first[i] - first[i - 1] >= 2, 'newcomers are spaced out');
  real.forEach(a => {
    const c = real.filter(b => b.t >= a.t && b.t <= a.t + 2).length;
    assert.ok(c <= 3, c + ' arrivals within 2s of ' + a.t);
  });
  const heart = L.spawns.find(sp => sp.type === 'heart');
  assert.ok(heart.t >= 38 && heart.t <= 42, 'heart around t=40');
  const tough = real.reduce((n, sp) => n + L.types[sp.type].hp, 0) / L.duration;
  assert.ok(tough >= 0.74 && tough <= 0.84, 'toughness ' + tough.toFixed(3));
});

test('everything is slow, stays inside the playfield and leaves by the left edge', () => {
  for (const k of Object.keys(L.types)) {
    for (const yf of [0, 0.5, 1]) {
      const s = arena();
      const e = Game.spawn(s, k, yf);
      const half = L.types[k].h / 2;
      let px = e.x;
      run(s, 26, s => {
        if (!s.enemies.includes(e)) return;
        const v = (px - e.x) / DT; px = e.x;
        assert.ok(v >= -0.01 && v <= 100.5, k + ' horizontal speed ' + v.toFixed(1));
        assert.ok(e.y - half >= Game.api.TOP - 0.01 && e.y + half <= H - Game.api.BOTTOM + 0.01, k + ' inside the playfield at y=' + e.y);
      });
      assert.ok(!s.enemies.includes(e), k + ' has left');
    }
  }
});

test('spitter3 is the only shooter: second half only, one slow aimed shot every 3s', () => {
  const firstSpit = L.spawns.find(sp => sp.type === 'spitter3');
  assert.ok(firstSpit.t >= L.duration / 2, 'spitter first appears at ' + firstSpit.t);
  for (const k of Object.keys(L.types).filter(k => k !== 'spitter3')) {
    const s = arena();
    Game.spawn(s, k, 0.5);
    let shots = 0;
    run(s, 14, s => { shots += shotsIn(s).length; });
    assert.strictEqual(shots, 0, k + ' never fires');
  }
  const s = arena();
  s.player.y = 220;
  const sp = Game.spawn(s, 'spitter3', 0.2);
  const times = [];
  run(s, 20, s => shotsIn(s).forEach(e => {
    times.push(s.flightT);
    assert.ok(Math.hypot(e.vx, e.vy) <= 85.5, 'slow shot');
    assert.ok(e.vx < 0 && e.vy > 0, 'lobbed at the player, down and to the left');
    assert.ok(e.x < W && e.x > s.player.x + 40, 'fires only on screen and in front of the rocket');
  }));
  assert.ok(times.length >= 2 && times.length <= 4, 'a few shots per pass: ' + times.length);
  assert.ok(times[0] >= 1.5, 'gives you a moment before the first shot');
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 2.6, 'refire gap');
  assert.ok(!s.enemies.includes(sp), 'it drifts off the left edge');
});

test('peeker3 flies in, stops to peek, then scoots past', () => {
  const s = arena();
  const p = Game.spawn(s, 'peeker3', 0.5);
  run(s, 2.2);
  const stopX = p.x;
  assert.ok(stopX > W * 0.7 && stopX < W - 8, 'stops fully on screen near the right edge at ' + stopX);
  assert.ok(p.hiding, 'covers its eyes while it waits');
  run(s, 1);
  assert.strictEqual(p.x, stopX, 'still waiting a second later');
  run(s, 1.5);
  assert.ok(p.x < stopX - 20 && !p.hiding, 'then it scoots');
  run(s, 8);
  assert.ok(!s.enemies.includes(p), 'and is gone');
});

test('hopper3 hops in arcs off the floor of its lane; puff3 bobs; neither follows the player', () => {
  const s = arena();
  const h = Game.spawn(s, 'hopper3', 0.5);
  let lo = Infinity, hi = -Infinity, floorTouches = 0, prevDy = 0, py = h.y;
  run(s, 6, () => {
    lo = Math.min(lo, h.y); hi = Math.max(hi, h.y);
    const dy = h.y - py; py = h.y;
    if (prevDy > 0 && dy < 0) floorTouches++;             // falling, then suddenly rising: a bounce
    prevDy = dy;
  });
  assert.ok(hi - lo >= 30 && hi - lo <= 70, 'hop height ' + (hi - lo));
  assert.ok(floorTouches >= 2, 'bounced ' + floorTouches + ' times');
  for (const k of ['hopper3', 'puff3', 'boot3', 'moonrock3']) {
    const ys = [40, 220].map(y => {
      const s = arena();
      s.player.y = y;
      const e = Game.spawn(s, k, 0.5);
      run(s, 2.3);
      return e.y;
    });
    assert.strictEqual(ys[0], ys[1], k + ' flies its own path');
  }
  const t = arena();
  const c = Game.spawn(t, 'puff3', 0.5);
  let top = Infinity, bottom = -Infinity;
  run(t, 6, () => { top = Math.min(top, c.y); bottom = Math.max(bottom, c.y); });
  assert.ok(bottom - top >= 16 && bottom - top <= 32, 'puff bobs gently: ' + (bottom - top));
});

test('scenery: Venus behind, Earth passing mid-trip, the Moon growing ahead, a lunar landing site', () => {
  const seen = t => {
    const calls = [], g = fakeCtx();
    L.scene.backdrop(g, env({ t: t, duration: L.duration, drawPlanet: (name, r, x, y) => calls.push({ name, r, x, y }) }));
    assert.strictEqual(typeof g.globalAlpha === 'number' ? g.globalAlpha : 1, 1, 'alpha is reset');
    return calls;
  };
  assert.ok(seen(0).some(c => c.name === 'VENUS' && c.x < W / 2), 'Venus at the left at the start');
  assert.ok(!seen(0).some(c => c.name === 'MOON' || c.name === 'EARTH'), 'nothing else yet');
  const earth = seen(L.duration / 2).find(c => c.name === 'EARTH');
  assert.ok(earth && earth.r <= 12 && earth.x > W * 0.2 && earth.x < W * 0.8, 'a small Earth mid-screen mid-trip');
  const mid = seen(L.duration - 12).find(c => c.name === 'MOON'), end = seen(L.duration).find(c => c.name === 'MOON');
  assert.ok(mid && end && end.r > mid.r && (end.r - mid.r) % 2 === 0, 'the Moon grows');
  assert.ok(!seen(L.duration).some(c => c.name === 'VENUS' || c.name === 'EARTH'), 'Venus and Earth are behind us');

  const ground = (w, cam) => {
    const g = fakeCtx(), planets = [], rects = [];
    g.fillRect = (x, y, rw, rh) => { g.counts.fillRect++; rects.push([x, y, rw, rh]); };
    L.scene.ground(g, env({ W: w, gy: H - 46 + cam, cam: cam, drawPlanet: (name, r, x, y) => planets.push({ name, r, x, y }) }));
    return { g, planets, rects };
  };
  for (const w of [460, 480, 700]) {
    const landed = ground(w, 0);
    assert.ok(landed.g.counts.fillRect > 40 && landed.g.counts.fillRect <= 500, 'a detailed landing site');
    assert.strictEqual(typeof landed.g.globalAlpha === 'number' ? landed.g.globalAlpha : 1, 1, 'alpha is reset');
    assert.ok(landed.planets.some(c => c.name === 'EARTH' && c.r >= 14 && c.r <= 20), 'the Earth hangs in the sky');
    const gy = H - 46;
    landed.rects.forEach(r => {                           // nothing tall where the rocket stands
      const overlapsMiddle = r[0] < w / 2 + 20 && r[0] + r[2] > w / 2 - 20;
      if (overlapsMiddle && r[1] < gy) assert.ok(r[2] > 40 && gy - r[1] <= 14, 'only low far hills behind the rocket: ' + r);
    });
    assert.ok(landed.rects.some(r => r[1] <= gy - 14 && r[3] >= 14 && r[2] === 1), 'a flag pole');
  }
  const a = ground(480, 0).planets[0], b = ground(480, 120).planets[0];
  assert.ok(Math.abs((b.y - a.y) - 18) < 0.01, 'the Earth shifts by cam * 0.15');
  assert.strictEqual(ground(480, 600).g.counts.fillRect, 0, 'nothing but space once the camera has climbed away');
});
