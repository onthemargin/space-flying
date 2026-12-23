// Run: node --test tests/levels/l2.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, fakeCtx, env, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l2.js');

// A bare flight with nothing scripted, to watch one thing at a time.
function arena() {
  Game.register(L);
  return Game.createGame(Object.assign({}, L, { spawns: [] }), W, H, { skipLaunch: true });
}
function run(s, seconds, each) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    Game.step(s, {}, DT);
    s.player.hearts = Game.PLAYER.hearts;
    s.player.invuln = 0;
    if (each) each(s);
  }
}
// Keep the rocket out of the way so nothing is wrecked by a collision.
function park(s) { s.player.x = 19; s.player.y = H - Game.api.BOTTOM - 6; }

test('level 2 meets the level contract', () => checkLevel(L));

test('level 2 is Mercury to Venus with its own cast, introduced one at a time', () => {
  assert.strictEqual(L.number, 2);
  assert.strictEqual(L.from, 'MERCURY');
  assert.strictEqual(L.to, 'VENUS');
  assert.strictEqual(L.fromShort, 'MERCURY');
  assert.strictEqual(L.toShort, 'VENUS');
  assert.strictEqual(L.title, 'MERCURY TO VENUS');
  assert.strictEqual(L.reached, 'YOU REACHED VENUS');
  const names = Object.keys(L.types);
  assert.ok(names.every(k => /2$/.test(k)), 'every type name ends in 2');
  assert.ok(names.filter(k => !L.types[k].hazard).length >= 3, 'three aliens');
  assert.ok(names.filter(k => L.types[k].hazard).length >= 2, 'two obstacles');
  assert.ok(L.spawns[0].t >= 3 && L.spawns[0].t <= 4 && L.spawns[0].type === 'sunbug2', 'opens gently with one sun-bug');
  const first = names.map(k => L.spawns.find(sp => sp.type === k).t).sort((a, b) => a - b);
  for (let i = 1; i < first.length; i++) assert.ok(first[i] - first[i - 1] >= 2, 'newcomers are spaced out');
});

test('the script is gentle: never more than 3 arrivals in 2 seconds, one heart near t=38, easy toughness', () => {
  const real = L.spawns.filter(sp => sp.type !== 'heart');
  real.forEach(a => {
    const c = real.filter(b => b.t >= a.t && b.t <= a.t + 2).length;
    assert.ok(c <= 3, c + ' arrivals in the 2s from ' + a.t);
  });
  const heart = L.spawns.filter(sp => sp.type === 'heart');
  assert.strictEqual(heart.length, 1);
  assert.ok(Math.abs(heart[0].t - 38) <= 1.5, 'heart at ' + heart[0].t);
  const tough = real.reduce((n, sp) => n + L.types[sp.type].hp, 0) / L.duration;
  assert.ok(tough >= 0.62 && tough <= 0.72, 'toughness ' + tough.toFixed(3));
  assert.ok(real.filter(sp => L.types[sp.type].hp === 1).length >= real.length * 0.7, 'mostly one-hit things');
});

test('nothing ever fires, everything is slow, stays in the playfield and leaves by the left edge', () => {
  for (const k of Object.keys(L.types)) {
    for (const y of [0, 0.5, 1]) {
      const s = arena();
      park(s);
      if (y === 1) s.player.y = 40;
      const e = Game.spawn(s, k, y);
      let shots = 0, px = e.x, py = null, calm = true;
      run(s, 24, s => {
        shots += s.events.filter(ev => ev.type === 'enemyShot').length;
        if (!s.enemies.includes(e)) return;
        const vx = (px - e.x) / DT;
        assert.ok(vx > 0 && vx <= 90.01, k + ' horizontal speed ' + vx.toFixed(1));
        if (py !== null) assert.ok(Math.abs(e.y - py) / DT <= 75, k + ' vertical speed ' + (Math.abs(e.y - py) / DT).toFixed(1));
        px = e.x; py = e.y;
        const half = L.types[k].h / 2;
        if (e.y < Game.api.TOP + half - 0.01 || e.y > H - Game.api.BOTTOM - half + 0.01) calm = false;
      });
      assert.ok(calm, k + ' stays inside the playfield from y=' + y);
      assert.strictEqual(shots, 0, k + ' never fires');
      assert.ok(!s.enemies.includes(e), k + ' leaves by the left edge');
    }
  }
});

test('sunbug2 marches in a straight line and ignores the player', () => {
  const ys = [40, 220].map(py => {
    const s = arena();
    s.player.y = py; s.player.x = 19;
    const a = Game.spawn(s, 'sunbug2', 0.4);
    run(s, 0.9);
    const b = Game.spawn(s, 'sunbug2', 0.4);
    const x0 = a.x;
    run(s, 3, () => {
      assert.ok(Math.abs(a.y - a.y0) <= 2 && Math.abs(b.y - b.y0) <= 2, 'only a tiny waddle');
    });
    assert.ok(Math.abs((x0 - a.x) / 3 - 60) < 1, 'steady 60 px/s');
    assert.ok(Math.abs((b.x - a.x) - 54) < 1, 'the line keeps its spacing');
    return a.y;
  });
  assert.strictEqual(ys[0], ys[1], 'flies its own path');
});

test('hopper2 hops up in arcs from its lane and lands back on it', () => {
  const s = arena();
  park(s);
  const e = Game.spawn(s, 'hopper2', 0.6);
  let top = e.y0, landings = 0, wasUp = false;
  run(s, 5, () => {
    assert.ok(e.y <= e.y0 + 0.001, 'never below its lane');
    top = Math.min(top, e.y);
    if (e.y0 - e.y > 15) wasUp = true;
    if (wasUp && e.y0 - e.y < 2) { landings++; wasUp = false; }
  });
  assert.ok(e.y0 - top >= 20 && e.y0 - top <= 32, 'hop height ' + (e.y0 - top));
  assert.ok(landings >= 3 && landings <= 6, 'a few easy-to-read hops: ' + landings);
});

test('shimmer2 zigzags slowly and only drifts gently toward the player', () => {
  const lanes = [40, 220].map(py => {
    const s = arena();
    s.player.x = 19; s.player.y = py;
    const e = Game.spawn(s, 'shimmer2', 0.5);
    let turns = 0, dir = 0, prev = e.y, prevLane = e.y0;
    run(s, 6, () => {
      const d = Math.sign(e.y - prev);
      if (d && dir && d !== dir) turns++;
      if (d) dir = d;
      prev = e.y;
      assert.ok(Math.abs(e.y0 - prevLane) / DT <= 30.01, 'lane drifts at most 30 px/s');
      prevLane = e.y0;
    });
    assert.ok(turns >= 3 && turns <= 5, 'zigzag turns in 6s: ' + turns);
    return e.y0;
  });
  assert.ok(lanes[1] - lanes[0] > 20, 'its lane leans toward the player: ' + lanes);
  assert.ok(lanes[1] - lanes[0] <= 360, 'but gently');
});

test('droplet2 sinks as it flies; slag2 is the slow tough one', () => {
  const s = arena();
  park(s); s.player.y = 30;
  const d = Game.spawn(s, 'droplet2', 0.2);
  const g = Game.spawn(s, 'slag2', 0.7);
  const dx = d.x, gx = g.x, dy = d.y;
  run(s, 3);
  assert.ok(d.y - dy > 15 && d.y - dy < 60, 'the droplet sinks a little: ' + (d.y - dy));
  assert.ok(gx - g.x < (dx - d.x) / 2, 'slag is less than half as fast as a droplet');
  assert.ok(Math.abs(g.y - g.y0) <= 6, 'slag barely bobs');
  assert.strictEqual(L.types.slag2.hp, 3);
  assert.ok(Object.keys(L.types).every(k => L.types[k].hp <= 3));
});

test('scenery: Mercury behind at the start, Venus ahead and bigger at the end, sky fades on the climb', () => {
  const seen = t => {
    const calls = [], g = fakeCtx();
    L.scene.backdrop(g, env({ t: t, duration: L.duration, drawPlanet: (name, r, x) => calls.push({ name, r, x }) }));
    assert.strictEqual(g.globalAlpha, 1, 'backdrop resets alpha');
    assert.ok(g.counts.fillRect >= 10, 'the Sun glows along the left edge');
    return calls;
  };
  assert.ok(seen(0).some(c => c.name === 'MERCURY' && c.x < W / 2), 'Mercury at the left at the start');
  assert.ok(!seen(0).some(c => c.name === 'VENUS'), 'no Venus yet');
  const mid = seen(L.duration - 12).find(c => c.name === 'VENUS'), end = seen(L.duration).find(c => c.name === 'VENUS');
  assert.ok(mid && end && end.r > mid.r, 'Venus grows');
  assert.ok(Number.isInteger(mid.r) && Number.isInteger(end.r) && (end.r - mid.r) % 2 === 0, 'whole-pixel radii in steps of 2');
  assert.ok(!seen(L.duration).some(c => c.name === 'MERCURY'), 'Mercury is long gone');
  for (const [w, h] of [[460, 230], [700, 820]]) {
    const landed = fakeCtx(), high = fakeCtx(), big = fakeCtx();
    L.scene.ground(landed, env({ W: w, H: h, gy: h - 46, cam: 0 }));
    L.scene.ground(high, env({ W: w, H: h, gy: h - 46 + 600, cam: 600 }));
    L.scene.backdrop(big, env({ W: w, H: h, t: 30, duration: L.duration }));
    assert.ok(landed.counts.fillRect > 30 && landed.counts.fillRect <= 500, 'a detailed landing site: ' + landed.counts.fillRect);
    assert.ok(high.counts.fillRect <= 4, 'nothing but space once the camera has climbed away');
    assert.ok(big.counts.fillRect <= 400, 'backdrop stays cheap at any size');
    assert.strictEqual(landed.globalAlpha, 1, 'alpha is reset');
  }
});

test('scenery: nothing tall stands where the rocket lands', () => {
  const rects = [];
  const g = { set fillStyle(v) {}, globalAlpha: 1, fillRect: (x, y, w, h) => rects.push([x, y, w, h]) };
  const gy = H - 46;
  L.scene.ground(g, env({ gy: gy, cam: 0 }));
  rects.forEach(r => {
    const tall = r[1] < gy - 2 && r[1] + r[3] > gy - 60 && r[2] < W;      // stands above the ground line, not a sky band
    if (tall) assert.ok(r[0] + r[2] <= W / 2 - 20 || r[0] >= W / 2 + 20, 'something stands at the landing spot: ' + r);
  });
});
