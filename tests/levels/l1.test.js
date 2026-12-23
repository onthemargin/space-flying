// Run: node --test tests/levels/l1.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, fakeCtx, env, W, H } = require('../contract.js');
const L = require('../../public/levels/l1.js');

test('level 1 meets the level contract', () => checkLevel(L));

test('level 1 is Earth to Mercury, an easy opener', () => {
  assert.strictEqual(L.number, 1);
  assert.strictEqual(L.from, 'EARTH');
  assert.strictEqual(L.to, 'MERCURY');
  assert.strictEqual(L.toShort, 'MERCURY');
  assert.strictEqual(L.spawns[0].type, 'drifter');
  assert.ok(L.spawns[0].t >= 3, 'a few seconds to find the keys');
  assert.ok(!L.types.shooter, 'nothing shoots back yet');
  // one new thing at a time: the first ten seconds only have slow drifters
  assert.ok(L.spawns.filter(sp => sp.t < 10).every(sp => sp.type === 'drifter'));
  assert.strictEqual(typeof L.scene.origin, 'function', 'the launch pad on Earth');
});

test('the trip leaves Earth behind and ends at Mercury under a huge Sun', () => {
  const seen = (t) => { const out = []; L.scene.backdrop(fakeCtx(), env({ t, duration: L.duration, drawPlanet: (name, r, x) => out.push({ name, r, x }) })); return out; };
  assert.ok(seen(0).some(p => p.name === 'EARTH'));
  assert.ok(!seen(0).some(p => p.name === 'MERCURY'));
  const end = seen(L.duration).find(p => p.name === 'MERCURY');
  assert.ok(end && end.x < W, 'Mercury is on screen at the end');
  assert.ok(!seen(L.duration).some(p => p.name === 'MOON'));
  const g = fakeCtx();
  L.scene.ground(g, env({ gy: H - 46, cam: 0 }));
  assert.ok(g.counts.fillRect >= 60, 'craters and a Sun, not a flat strip');
});
