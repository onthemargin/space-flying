// Space Flying — level 2: Mercury to Venus. The second-easiest flight: a small step
// up from level 1, close to the Sun, and nothing shoots. Its own cast: three aliens
// (a marching sun-bug, a hopping fire sprite, a zigzagging heat ghost) and two
// obstacles (a sinking molten droplet, a slow chunk of slag). No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  // Keep a lane far enough from the playfield edges that `reach` pixels of swing fit.
  function lane(e, s, api, up, down) {
    e.y0 = clamp(e.y0, api.TOP + up, s.h - api.BOTTOM - down);
  }

  const HOP = 26, ZIG = 26;

  const types = {
    // alien: a sun-bug that marches straight ahead with a tiny waddle; they come in lines
    sunbug2: { w: 14, h: 10, hp: 1, score: 100, hazard: false, move: function (e, s, dt, api) {
      e.x -= 60 * dt;
      lane(e, s, api, 7, 7);
      e.y = e.y0 + Math.sin(e.age * 9) * 1.2;
    } },
    // alien: a little fire sprite that hops up in even arcs and lands back on its lane
    hopper2: { w: 12, h: 14, hp: 1, score: 125, hazard: false, move: function (e, s, dt, api) {
      e.x -= 70 * dt;
      lane(e, s, api, 7 + HOP, 7);
      e.y = e.y0 - Math.abs(Math.sin(e.age * 2.4)) * HOP;
    } },
    // alien: a heat-shimmer ghost that zigzags slowly, its lane leaning gently toward the rocket
    shimmer2: { w: 16, h: 16, hp: 2, score: 200, hazard: false, move: function (e, s, dt, api) {
      e.x -= 45 * dt;
      e.y0 += clamp(s.player.y - e.y0, -10 * dt, 10 * dt);
      lane(e, s, api, 8 + ZIG, 8 + ZIG);
      const p = (e.age / 3 + 0.25 + (e.id % 2) * 0.5) % 1;        // a triangle wave that starts on the lane
      e.y = e.y0 + (4 * Math.abs(p - 0.5) - 1) * ZIG;
    } },
    // obstacle: a drop of molten rock, quick and small, sinking as it flies
    droplet2: { w: 10, h: 10, hp: 1, score: 50, hazard: true, move: function (e, s, dt, api) {
      e.x -= 80 * dt;
      e.y = clamp(e.y + (12 + e.vy * 0.4) * dt, api.TOP + 5, s.h - api.BOTTOM - 5);
    } },
    // obstacle: a big chunk of cooled slag, very slow and tough, barely bobbing
    slag2: { w: 22, h: 16, hp: 3, score: 100, hazard: true, move: function (e, s, dt, api) {
      e.x -= 35 * dt;
      lane(e, s, api, 12, 12);
      e.y = e.y0 + Math.sin(e.age * 0.7 + e.id) * 4;
    } },
  };

  // Sprites: facing left, lit from the top-left.
  const sprites = {
    sunbug2: {
      palette: { O: '#ffa630', o: '#c2591a', H: '#ffe08a', S: '#8a2e12', F: '#7a3a2a', f: '#b05a3a',
        E: '#f6f6fb', P: '#1b1230', L: '#5a2a1a' },
      rows: [
        'L.L...oOOOOo..',
        '.L.LoHHHOOOOo.',
        '.fffHHOSOOSOOo',
        'fEEFHOOOOOOOOo',
        'fPEFOOSOOOSOoo',
        'fFFFOOOOOOOOoo',
        '.FFFoOOSOOOooo',
        '..FooooooooooL',
        '..L..L..L..L..',
        '.L..L..L..L...',
      ],
      alt: [
        '.L.L..oOOOOo..',
        '.L.LoHHHOOOOo.',
        '.fffHHOSOOSOOo',
        'fEEFHOOOOOOOOo',
        'fPEFOOSOOOSOoo',
        'fFFFOOOOOOOOoo',
        '.FFFoOOSOOOooo',
        '..FooooooooooL',
        '..L..L..L..L..',
        '...L..L..L..L.',
      ],
    },
    hopper2: {
      palette: { Y: '#ffe46a', O: '#ff9a2e', R: '#e8482a', W: '#fff6c8', E: '#f6f6fb', P: '#1b1230', M: '#8a2414' },
      rows: [
        '.....O......',
        '....OO..R...',
        '....OYO.O...',
        '...OOYORO...',
        '..OOYYYOOR..',
        '..OYWWYYOR..',
        '.OOYWYYYOOR.',
        '.OYEEYYEEOR.',
        'OOYPEYYPEORR',
        'OOYYYYYYYORR',
        'ROYYMMMYYOR.',
        '.ROOYYYOORR.',
        '..RROOORRR..',
        '..RR....RR..',
      ],
      alt: [
        '......O.....',
        '...R.OO.....',
        '...O.OYO....',
        '...OROYOO...',
        '..OOYYYOOR..',
        '..OYWWYYOR..',
        '.OOYWYYYOOR.',
        '.OYEEYYEEOR.',
        'OOYPEYYPEORR',
        'OOYYYYYYYORR',
        'ROYYMMMYYOR.',
        '.ROOYYYOORR.',
        '..RROOORRR..',
        '.RR......RR.',
      ],
    },
    shimmer2: {
      palette: { W: '#ffe6cc', w: '#f2a878', H: '#ffffff', p: '#c8685a', P: '#3a1430', M: '#e8405a', B: '#ffb0a0' },
      rows: [
        '.....wWWWWw.....',
        '...wWHHWWWWWw...',
        '..wWHHWWWWWWWw..',
        '.wWHHWWWWWWWWWw.',
        '.WHHWWWWWWWWWWp.',
        'wWHPPWWWPPWWWWpp',
        'wWWPPWWWPPWWWWpp',
        'wWBWWWWWWWBWWWpp',
        'wWWWWPPPWWWWWwpp',
        'wWWWWWMMWWWWWwpp',
        'wWWWWWWWWWWWwwpp',
        'wWWWWWWWWWWWwwpp',
        'wWWWWWWWWWWwwppp',
        'wWWwWWWwWWWwwppp',
        '.Ww.wWw.wWw.wpp.',
        '..w..w...w...p..',
      ],
      alt: [
        '.....wWWWWw.....',
        '...wWHHWWWWWw...',
        '..wWHHWWWWWWWw..',
        '.wWHHWWWWWWWWWw.',
        '.WHHWWWWWWWWWWp.',
        'wWHPPWWWPPWWWWpp',
        'wWWPPWWWPPWWWWpp',
        'wWBWWWWWWWBWWWpp',
        'wWWWWPPPWWWWWwpp',
        'wWWWWWMMWWWWWwpp',
        'wWWWWWWWWWWWwwpp',
        'wWWWWWWWWWWWwwpp',
        'wWWWWWWWWWWwwppp',
        'wWWWwWWWwWWWwppp',
        'wW.wWw.wWw.wwpp.',
        '.w..w...w...p...',
      ],
    },
    droplet2: {
      palette: { O: '#ff7a2a', o: '#b8341a', H: '#fff0a0', Y: '#ffc844', d: '#6a1e12' },
      rows: [
        '.......oO.',
        '.....oOOo.',
        '...oOOOo..',
        '..OHYOOOo.',
        '.OHYYOOOOo',
        '.OYYOOdOOo',
        '.OOOOOOOoo',
        '.oOOdOOooo',
        '..oOOOooo.',
        '...oooo...',
      ],
    },
    slag2: {
      palette: { G: '#6e5c5c', g: '#40323a', H: '#a8948c', d: '#261a20', L: '#ff8a2e', Y: '#ffd95a' },
      rows: [
        '......gGGGGg..........',
        '....gGHHGGGGGg..gGg...',
        '...GHHGGGLGGGGGGGGGg..',
        '..GHHGGGGLLGGGGdGGGGg.',
        '.GHHGGdGGGYLGGGGGGGGg.',
        '.GHGGGGGGGLLGGGGGGLGgg',
        'GHGGGGGGGLYGGGGGGLLGgg',
        'GGGGLGGGGLGGGdGGGYLggg',
        'GGGLYLGGGGGGGGGGGGLggg',
        'gGGGLLGGGGGdGGGGGGgggg',
        'gGGGGLGGGGGGGGGGGggggg',
        '.gGGGGGGdGGGGGLGgggggg',
        '.gGGGGGGGGGGGLLggggg..',
        '..ggGGGGGGGGGgLgggg...',
        '....gggGGGgggggg......',
        '......gggggg..........',
      ],
      alt: [
        '......gGGGGg..........',
        '....gGHHGGGGGg..gGg...',
        '...GHHGGGYGGGGGGGGGg..',
        '..GHHGGGGLYGGGGdGGGGg.',
        '.GHHGGdGGGLLGGGGGGGGg.',
        '.GHGGGGGGGYLGGGGGGYGgg',
        'GHGGGGGGGLLGGGGGGLYGgg',
        'GGGGYGGGGLGGGdGGGLLggg',
        'GGGLLYGGGGGGGGGGGGLggg',
        'gGGGLLGGGGGdGGGGGGgggg',
        'gGGGGLGGGGGGGGGGGggggg',
        '.gGGGGGGdGGGGGYGgggggg',
        '.gGGGGGGGGGGGLLggggg..',
        '..ggGGGGGGGGGgLgggg...',
        '....gggGGGgggggg......',
        '......gggggg..........',
      ],
    },
  };

  // ---- scenery ------------------------------------------------------------------
  const SKY = ['#7a3a14', '#a85a1c', '#c87e26', '#dca036', '#ecc050', '#f4d874'];
  // darker cloud streaks high in the sky: [x fraction, y as a fraction of H, width fraction]
  const STREAKS = [[0.04, 0.07, 0.3], [0.55, 0.13, 0.36], [0.22, 0.21, 0.26], [0.7, 0.28, 0.24],
    [0.08, 0.35, 0.34], [0.5, 0.41, 0.3], [0.3, 0.47, 0.22]];
  // glowing cracks in the basalt: [x fraction, depth below the ground line, steps, direction]
  const CRACKS = [[0.06, 8, 4, 1], [0.24, 22, 3, -1], [0.36, 10, 3, 1], [0.6, 26, 4, -1], [0.7, 9, 3, 1], [0.9, 20, 4, -1]];
  // flat slabs lying in the ground: [x fraction, depth, width]
  const SLABS = [[0.02, 30, 16], [0.15, 12, 12], [0.3, 34, 18], [0.44, 16, 10], [0.52, 36, 14], [0.66, 30, 12],
    [0.8, 12, 16], [0.86, 36, 10], [0.95, 8, 12]];
  // flat rocks resting on the ground line, clear of the rocket: [x fraction, width, height]
  const ROCKS = [[0.2, 14, 3], [0.31, 9, 2], [0.63, 12, 3], [0.74, 18, 4]];

  // A stepped mound: `steps` slabs narrowing toward the top.
  function mound(ctx, cx, base, width, height, steps, top) {
    for (let i = 0; i < steps; i++) {
      const k = i / steps, w = Math.round(width * (1 - k * (1 - top)));
      const y0 = Math.round(base - height * (i + 1) / steps), y1 = Math.round(base - height * i / steps);
      ctx.fillRect(Math.round(cx - w / 2), y0, w, y1 - y0);
    }
  }

  // A far volcano with a glowing crater and one lava trickle down its lit side.
  function volcano(ctx, cx, gy, width, height, flicker) {
    ctx.fillStyle = '#8a4a20';
    mound(ctx, cx, gy, width, height, 7, 0.2);
    ctx.fillStyle = '#a86028';                                    // sunlit left flank
    mound(ctx, cx - width * 0.2, gy, width * 0.3, height * 0.5, 3, 0.3);
    const cw = Math.max(4, Math.round(width * 0.2) & ~1), x = Math.round(cx - cw / 2), top = Math.round(gy - height);
    ctx.fillStyle = flicker ? '#ffd95a' : '#ffb03a'; ctx.fillRect(x + 1, top - 1, cw - 2, 2);
    ctx.fillStyle = '#e8582a';
    ctx.fillRect(x + 1, top + 1, 2, 7); ctx.fillRect(x - 1, top + 8, 2, 8); ctx.fillRect(x - 3, top + 16, 2, 6);
    ctx.globalAlpha *= 0.45;                                      // a puff of smoke
    ctx.fillStyle = '#6a3a1a';
    ctx.fillRect(x + 1, top - 6, cw, 3); ctx.fillRect(x + 4, top - 11, cw + 2, 3);
    ctx.globalAlpha /= 0.45;
  }

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t;
      // the Sun is close by, off the left edge: dim dithered columns of glow, fading as we fly away
      const fade = 1 - 0.55 * Math.min(1, t / env.duration), seg = Math.ceil(H / 20);
      for (let i = 0; i < 6; i++) {
        ctx.globalAlpha = (0.2 - i * 0.03) * fade;
        ctx.fillStyle = i < 2 ? '#ffb03a' : '#ff7a2a';
        if (i < 2) { ctx.fillRect(i * 3, 0, 3, H); continue; }
        for (let y = (i % 2) * seg; y < H; y += seg * 2) ctx.fillRect(i * 3, y, 3, seg);
      }
      ctx.globalAlpha = 1;
      const mx = 40 - t * 13;                                     // little Mercury falls behind, lit by the Sun
      if (mx > -50) env.drawPlanet('MERCURY', 38, mx, H * 0.6);
      const u = Math.min(1.2, (t - (env.duration - 24)) / 24);    // Venus grows ahead
      if (u > 0) {
        const r = 14 + 4 * Math.floor(Math.min(1, u) * 8);        // in steps, so few sizes are ever drawn
        env.drawPlanet('VENUS', r, W + 60 - u * (W * 0.3 + 60), H * 0.44);
      }
    },

    // The landing site on Venus, and the launch site of level 3.
    // env: { W, H, gy, cam, clock, lifted, drawPlanet }. The rocket stands at W/2 on gy.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam;
      const air = Math.max(0, 1 - cam / 230);                     // thick yellow cloud, gone once we climb out
      if (air > 0) {
        ctx.globalAlpha = air * 0.92;
        const band = Math.ceil(H / SKY.length);
        SKY.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * band, W, band); });
        ctx.globalAlpha = air * 0.5;
        STREAKS.forEach(function (k, i) {                         // slow dark streaks of cloud
          const w = Math.round(W * k[2]), y = Math.round(H * k[1]);
          const x = Math.round((W * k[0] + env.clock * (3 + i % 3)) % (W + w)) - w;
          ctx.fillStyle = '#9a5a1a'; ctx.fillRect(x, y, w, 3);
          ctx.fillStyle = '#b87424'; ctx.fillRect(x + Math.round(w * 0.2), y + 3, Math.round(w * 0.6), 2);
        });
      }
      ctx.globalAlpha = 1;
      if (gy - 56 >= H) return;

      // far away, near the edges: two volcanoes, hazy through the thick air
      const flick = Math.floor(env.clock * 2) % 2 === 0;
      ctx.globalAlpha = 0.6 + 0.4 * (1 - air);
      volcano(ctx, W * 0.11, gy, W * 0.24, 42, flick);
      volcano(ctx, W * 0.9, gy, W * 0.2, 32, !flick);
      ctx.globalAlpha = 1;
      if (gy >= H) return;

      ctx.fillStyle = '#3a2c2c'; ctx.fillRect(0, gy, W, H - gy);  // dark basalt
      ctx.fillStyle = '#7a5a44'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#2e2226'; ctx.fillRect(0, gy + 18, W, H - gy - 18);
      ctx.fillStyle = '#241a20'; ctx.fillRect(0, gy + 34, W, H - gy - 34);
      SLABS.forEach(function (c) {
        const x = Math.round(W * c[0]), y = gy + c[1];
        ctx.fillStyle = '#1c1418'; ctx.fillRect(x, y, c[2], 3);
        ctx.fillStyle = '#5a4640'; ctx.fillRect(x + 1, y - 1, c[2] - 3, 1);
      });
      CRACKS.forEach(function (c, i) {                            // lava showing through, glowing in turn
        const hot = (Math.floor(env.clock * 1.5) + i) % 3 === 0;
        for (let j = 0; j < c[2]; j++) {
          const x = Math.round(W * c[0]) + j * 5 * c[3], y = gy + c[1] + j * 3;
          ctx.fillStyle = '#c2401a'; ctx.fillRect(x, y, 7, 3);
          ctx.fillStyle = hot ? '#ffe46a' : '#ffa630'; ctx.fillRect(x + 1, y + 1, 5, 1);
        }
      });
      ROCKS.forEach(function (b) {
        const x = Math.round(W * b[0]);
        ctx.fillStyle = '#4a3838'; ctx.fillRect(x, gy - b[2] + 1, b[1], b[2]);
        ctx.fillStyle = '#9a7a5a'; ctx.fillRect(x + 1, gy - b[2], b[1] - 3, 1);
        ctx.fillStyle = '#1c1418'; ctx.fillRect(x + 2, gy + 2, b[1] + 2, 1);
      });
    },
  };

  const def = {
    number: 2, from: 'MERCURY', to: 'VENUS', title: 'MERCURY TO VENUS', fromShort: 'MERCURY', toShort: 'VENUS',
    go: 'FLY ON TO VENUS', reached: 'YOU REACHED VENUS',
    duration: 62, shot: '#ffb03a',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // first half: one newcomer at a time, with room to breathe
      wave(3.5, 'sunbug2', [0.5]),
      wave(6.5, 'sunbug2', [0.35, 0.35], 0.9),
      wave(11, 'droplet2', [0.55]),
      wave(13.5, 'hopper2', [0.5]),
      wave(16.5, 'sunbug2', [0.7, 0.7, 0.7], 0.9),
      wave(20.5, 'slag2', [0.4]),
      wave(23, 'hopper2', [0.35, 0.7], 1.3),
      wave(26.5, 'shimmer2', [0.5]),
      wave(29.5, 'droplet2', [0.2, 0.6], 1.6),
      // second half: the same friends, a little closer together
      wave(33, 'sunbug2', [0.4, 0.4, 0.4], 0.9),
      wave(36, 'shimmer2', [0.7]),
      wave(38, 'heart', [0.5]),
      wave(39.5, 'hopper2', [0.65, 0.3], 1.2),
      wave(42.5, 'droplet2', [0.45]),
      wave(44, 'shimmer2', [0.3]),
      wave(46, 'sunbug2', [0.65, 0.65, 0.65], 0.9),
      wave(49.5, 'slag2', [0.6]),
      wave(51, 'hopper2', [0.35, 0.75], 1.2),
      wave(53.5, 'shimmer2', [0.5]),
      wave(55, 'droplet2', [0.25, 0.6], 1),
      wave(57, 'sunbug2', [0.5, 0.5], 0.9)
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
