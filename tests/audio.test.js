// Run: node --test tests/audio.test.js — the sound data and the music maths (the Web Audio part needs a browser).
const test = require('node:test');
const assert = require('node:assert');
const A = require('../public/audio.js');

test('every thing that happens in the game has a sound', () => {
  for (const name of ['shot', 'enemyShot', 'boom', 'bigboom', 'hit', 'hurt', 'pickup', 'launch', 'touchdown', 'cheer', 'gameover', 'select']) {
    const fx = A.SFX[name];
    assert.ok(Array.isArray(fx) && fx.length >= 1, name);
    for (const seg of fx) {
      assert.ok(['square', 'triangle', 'sawtooth', 'sine', 'noise'].includes(seg.wave), name + ' wave');
      assert.ok(seg.dur > 0 && (seg.at || 0) >= 0 && (seg.at || 0) + seg.dur <= 3.2, name + ' length');
      assert.ok(seg.vol > 0 && seg.vol <= 0.6, name + ' volume');
      if (seg.wave !== 'noise') assert.ok(seg.f0 >= 30 && seg.f0 <= 4000 && seg.f1 >= 30 && seg.f1 <= 4000, name + ' pitch');
    }
  }
});

test('the shot is short and quiet: it plays five times a second', () => {
  const end = Math.max(...A.SFX.shot.map(s => (s.at || 0) + s.dur));
  assert.ok(end <= 0.12);
  assert.ok(A.SFX.shot.every(s => s.vol <= 0.2));
});

test('notes: A4 is 440 Hz and an octave doubles', () => {
  assert.ok(Math.abs(A.hz(0) - 440) < 1e-9);
  assert.ok(Math.abs(A.hz(12) - 880) < 1e-9);
  assert.ok(Math.abs(A.hz(-12) - 220) < 1e-9);
});

test('each of the nine levels has its own tune, and the music speeds up along the journey', () => {
  const songs = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(A.song);
  songs.forEach((s, i) => {
    assert.strictEqual(s.steps, 64, 'four bars of sixteenths');
    assert.strictEqual(s.lead.length, 64);
    assert.strictEqual(s.bass.length, 64);
    assert.ok(s.lead.filter(n => n !== null).length >= 24, 'a real melody');
    for (const n of s.lead.concat(s.bass)) assert.ok(n === null || (Number.isInteger(n) && n >= -36 && n <= 24), 'note in range: ' + n);
    if (i) assert.ok(s.bpm > songs[i - 1].bpm, 'faster than the level before');
    assert.ok(s.bpm >= 96 && s.bpm <= 160);
  });
  const sigs = new Set(songs.map(s => s.lead.join(',')));
  assert.strictEqual(sigs.size, 9, 'no two levels share a melody');
  assert.deepStrictEqual(A.song(3), A.song(3), 'the same tune every time');
});

test('the scheduler queues exactly the steps that fall inside the look-ahead window', () => {
  // (next step index, its time, now, look-ahead, seconds per step) -> [{ step, time }]
  assert.deepStrictEqual(A.due(0, 1.0, 0.5, 0.2, 0.125), []);
  assert.deepStrictEqual(A.due(0, 1.0, 0.95, 0.2, 0.125), [{ step: 0, time: 1.0 }, { step: 1, time: 1.125 }]);
  const d = A.due(63, 2.0, 2.0, 0.2, 0.125);
  assert.deepStrictEqual(d.map(x => x.step), [63, 64]);
  // after a stall (a backgrounded tab) it does not machine-gun the missed steps
  assert.ok(A.due(0, 1.0, 30, 0.2, 0.125).length <= 3);
});

test('the home screen has a tune of its own, calmer than any level', () => {
  const t = A.song('title');
  assert.strictEqual(t.lead.length, 64);
  assert.ok(t.bpm < A.song(1).bpm, 'slower than level 1');
  assert.ok(t.lead.filter(n => n !== null).length >= 20);
  for (let n = 1; n <= 9; n++) assert.notStrictEqual(t.lead.join(','), A.song(n).lead.join(','));
});
