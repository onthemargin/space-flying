// Space Flying — sound. Everything is synthesised with Web Audio: there are no
// audio files. The sound data and the music maths are plain functions (tested
// under node); create() is the part that needs a browser.
(function (root) {
  'use strict';

  // ---- effects: each is a few layered blips -----------------------------------
  // { wave, f0 -> f1 (Hz; for noise, the low-pass cutoff), dur, vol, at (start offset) }
  const SFX = {
    shot: [{ wave: 'square', f0: 980, f1: 420, dur: 0.07, vol: 0.1 }],
    enemyShot: [{ wave: 'sawtooth', f0: 300, f1: 140, dur: 0.14, vol: 0.12 }],
    hit: [{ wave: 'square', f0: 260, f1: 180, dur: 0.05, vol: 0.14 }],
    boom: [
      { wave: 'noise', f0: 3200, f1: 300, dur: 0.28, vol: 0.34 },
      { wave: 'sine', f0: 170, f1: 48, dur: 0.24, vol: 0.34 },
    ],
    bigboom: [
      { wave: 'noise', f0: 4000, f1: 120, dur: 1.5, vol: 0.5 },
      { wave: 'sine', f0: 140, f1: 32, dur: 1.2, vol: 0.5 },
      { wave: 'noise', f0: 2400, f1: 200, dur: 0.6, vol: 0.4, at: 0.35 },
      { wave: 'noise', f0: 2000, f1: 160, dur: 0.7, vol: 0.36, at: 0.8 },
    ],
    hurt: [
      { wave: 'sawtooth', f0: 420, f1: 70, dur: 0.38, vol: 0.3 },
      { wave: 'noise', f0: 1800, f1: 200, dur: 0.3, vol: 0.24 },
    ],
    pickup: [
      { wave: 'square', f0: 660, f1: 660, dur: 0.08, vol: 0.16 },
      { wave: 'square', f0: 880, f1: 880, dur: 0.08, vol: 0.16, at: 0.08 },
      { wave: 'square', f0: 1320, f1: 1320, dur: 0.16, vol: 0.16, at: 0.16 },
    ],
    launch: [                                       // engines light, then roar for the climb
      { wave: 'noise', f0: 200, f1: 900, dur: 1.5, vol: 0.22 },
      { wave: 'noise', f0: 900, f1: 2600, dur: 1.7, vol: 0.4, at: 1.4 },
      { wave: 'sawtooth', f0: 50, f1: 110, dur: 1.7, vol: 0.2, at: 1.4 },
    ],
    touchdown: [
      { wave: 'sine', f0: 110, f1: 40, dur: 0.3, vol: 0.45 },
      { wave: 'noise', f0: 900, f1: 150, dur: 0.4, vol: 0.28 },
    ],
    cheer: [                                        // a little fanfare for the confetti
      { wave: 'square', f0: 523, f1: 523, dur: 0.13, vol: 0.16, at: 0.25 },
      { wave: 'square', f0: 659, f1: 659, dur: 0.13, vol: 0.16, at: 0.39 },
      { wave: 'square', f0: 784, f1: 784, dur: 0.13, vol: 0.16, at: 0.53 },
      { wave: 'square', f0: 1047, f1: 1047, dur: 0.3, vol: 0.18, at: 0.67 },
      { wave: 'square', f0: 784, f1: 784, dur: 0.12, vol: 0.14, at: 1.0 },
      { wave: 'square', f0: 1047, f1: 1047, dur: 0.6, vol: 0.2, at: 1.13 },
      { wave: 'triangle', f0: 262, f1: 262, dur: 0.6, vol: 0.3, at: 1.13 },
    ],
    gameover: [
      { wave: 'triangle', f0: 392, f1: 392, dur: 0.22, vol: 0.3 },
      { wave: 'triangle', f0: 330, f1: 330, dur: 0.22, vol: 0.3, at: 0.24 },
      { wave: 'triangle', f0: 262, f1: 262, dur: 0.22, vol: 0.3, at: 0.48 },
      { wave: 'triangle', f0: 196, f1: 185, dur: 0.6, vol: 0.32, at: 0.72 },
    ],
    select: [{ wave: 'square', f0: 700, f1: 760, dur: 0.05, vol: 0.12 }],
  };

  // ---- music ------------------------------------------------------------------
  // Notes are semitones from A4 (440 Hz).
  function hz(n) { return 440 * Math.pow(2, n / 12); }

  const MINOR = [0, 2, 3, 5, 7, 8, 10];
  // Four bars, one chord each, as steps of the minor scale.
  const CHORDS = [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6]];
  // One bar of melody in sixteenths: which chord tone to play (0 root, 1 third, 2 fifth, 3 octave, 4 high third), -1 rests.
  const RIFFS = [
    [0, -1, 2, -1, 3, -1, 2, 1, 0, -1, 2, -1, 3, 2, 1, -1],
    [3, -1, -1, 2, -1, -1, 1, -1, 2, -1, -1, 1, -1, 0, 1, 2],
    [0, 1, 2, 3, 2, 1, 0, -1, 1, 2, 3, 4, 3, 2, 1, -1],
    [2, -1, 2, 3, -1, 2, -1, 1, 2, -1, 1, 0, -1, 1, 2, -1],
    [0, -1, -1, 0, 2, -1, 3, -1, 4, -1, 3, -1, 2, -1, 1, -1],
  ];
  const BASS = [0, -1, -1, 0, -1, -1, 0, -1, 0, -1, -1, 0, -1, 2, -1, -1];
  // Per level: key, which chords, and which riff on each of the four bars.
  const TUNES = [
    { key: 0, chords: 0, bars: [0, 0, 0, 2] },
    { key: -2, chords: 1, bars: [1, 0, 1, 2] },
    { key: 3, chords: 2, bars: [3, 3, 0, 2] },
    { key: -5, chords: 0, bars: [0, 3, 0, 4] },
    { key: 2, chords: 1, bars: [4, 0, 4, 2] },
    { key: -3, chords: 2, bars: [2, 1, 2, 3] },
    { key: 5, chords: 0, bars: [3, 4, 3, 2] },
    { key: -7, chords: 1, bars: [2, 3, 2, 4] },
    { key: 0, chords: 2, bars: [2, 4, 2, 2] },
  ];

  function tone(key, degree, i) {                   // i-th tone of the triad on a scale degree
    const step = degree + [0, 2, 4, 7, 9][i];
    return key + MINOR[step % 7] + 12 * Math.floor(step / 7);
  }

  // The tune for a level: 64 sixteenth-note steps of lead and bass, and a tempo that climbs with the level.
  // song('title') is the home screen's: slower, and played without the snare.
  const TITLE = { key: -4, chords: 1, bars: [4, 1, 4, 3] };
  function song(level) {
    const title = level === 'title';
    const n = title ? 0 : Math.max(1, Math.min(TUNES.length, level)), T = title ? TITLE : TUNES[n - 1];
    const lead = [], bass = [];
    for (let bar = 0; bar < 4; bar++) {
      const degree = CHORDS[T.chords][bar], riff = RIFFS[T.bars[bar]];
      for (let i = 0; i < 16; i++) {
        lead.push(riff[i] < 0 ? null : tone(T.key, degree, riff[i]) - 12);
        bass.push(BASS[i] < 0 ? null : tone(T.key, degree, BASS[i]) - 24);
      }
    }
    return { bpm: title ? 84 : 100 + 6 * (n - 1), steps: 64, lead: lead, bass: bass, soft: title };
  }

  // Which steps to queue now: those starting before now + look. After a long stall
  // (a tab in the background) it picks up from now instead of replaying what was missed.
  function due(step, time, now, look, stepDur) {
    const out = [];
    if (time < now - 0.5) time = now;
    while (time < now + look) { out.push({ step: step, time: time }); step++; time += stepDur; }
    return out;
  }

  // ---- the browser part -------------------------------------------------------
  function create() {
    const AC = root.AudioContext || root.webkitAudioContext;
    let ctx = null, master = null, musicBus = null, noise = null, muted = false;
    let tune = null, step = 0, nextTime = 0, timer = 0;

    function unlock() {                             // browsers only allow sound after a key or a tap
      if (!AC) return;
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended' && !held) ctx.resume();
      if (tune && !timer) begin();                  // a tune was asked for before sound was allowed
    }

    function blip(seg, t, out) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(seg.vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seg.dur);
      g.connect(out);
      let src;
      if (seg.wave === 'noise') {
        src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = seg.high ? 'highpass' : 'lowpass';
        f.frequency.setValueAtTime(seg.f0, t);
        f.frequency.exponentialRampToValueAtTime(seg.f1, t + seg.dur);
        src.connect(f); f.connect(g);
      } else {
        src = ctx.createOscillator(); src.type = seg.wave;
        src.frequency.setValueAtTime(seg.f0, t);
        src.frequency.exponentialRampToValueAtTime(seg.f1, t + seg.dur);
        src.connect(g);
      }
      src.start(t); src.stop(t + seg.dur + 0.03);
    }

    function sfx(name) {
      if (!ctx || muted || !SFX[name]) return;
      const t = ctx.currentTime + 0.005;
      SFX[name].forEach(function (seg) { blip(seg, t + (seg.at || 0), master); });
    }

    function tick() {
      if (!ctx || !tune || ctx.state !== 'running') return;
      const dur = 60 / tune.bpm / 4;
      const q = due(step, nextTime, ctx.currentTime, 0.2, dur);
      q.forEach(function (s) {
        const i = s.step % tune.steps, lead = tune.lead[i], bass = tune.bass[i];
        if (lead !== null) blip({ wave: 'square', f0: hz(lead), f1: hz(lead), dur: dur * 1.7, vol: 0.09 }, s.time, musicBus);
        if (bass !== null) blip({ wave: 'triangle', f0: hz(bass), f1: hz(bass), dur: dur * 2.6, vol: 0.3 }, s.time, musicBus);
        if (i % 8 === 0) blip({ wave: 'sine', f0: 130, f1: 45, dur: 0.12, vol: 0.3 }, s.time, musicBus);                   // kick
        if (i % 8 === 4 && !tune.soft) blip({ wave: 'noise', f0: 5000, f1: 1500, dur: 0.09, vol: 0.12 }, s.time, musicBus);             // snare
        if (i % 2 === 0) blip({ wave: 'noise', high: true, f0: 7000, f1: 9000, dur: 0.03, vol: 0.05 }, s.time, musicBus); // hat
      });
      if (q.length) { step = q[q.length - 1].step + 1; nextTime = q[q.length - 1].time + dur; }
    }

    // Start the tune for a level, or stop the music with music(null).
    function music(level) {
      clearInterval(timer); timer = 0;
      tune = level ? song(level) : null;
      if (!ctx) return;
      if (tune) begin();
      else { musicBus.gain.cancelScheduledValues(ctx.currentTime); musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.08); }
    }
    function begin() {
      const t = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setTargetAtTime(0.55, t, 0.05);
      step = 0; nextTime = t + 0.08;
      timer = setInterval(tick, 50);
      tick();
    }

    let held = false;
    function pause(on) {                            // freeze everything while the game is paused
      if (on === held) return;
      held = on;
      if (!ctx) return;
      if (on) ctx.suspend(); else ctx.resume();
    }
    function setMuted(on) {
      muted = !!on;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
    }

    return { unlock: unlock, sfx: sfx, music: music, pause: pause, setMuted: setMuted,
      get muted() { return muted; }, get playing() { return !!tune; },
      get running() { return !!ctx && ctx.state === 'running'; } };
  }

  const api = { SFX: SFX, hz: hz, song: song, due: due, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFAudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
