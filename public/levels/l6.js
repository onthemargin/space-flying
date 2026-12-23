// Space Flying — level 6: Europa to Titan. The midpoint: out from Jupiter, through
// Saturn's rings, down into Titan's orange haze. Its own cast (every name ends
// in 4), the scripted arrivals, and the scenery. No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  // keep a lane centre far enough from the playfield edges for a path that swings by `reach`
  function lane(e, s, api, reach) { return clamp(e.y0, api.TOP + reach, s.h - api.BOTTOM - reach); }

  const types = {
    // obstacle: ring ice streaming in diagonal lanes, slanting toward the middle
    shard6: { w: 12, h: 10, hp: 1, score: 50, hazard: true, move: function (e, s, dt, api) {
      const mid = (api.TOP + s.h - api.BOTTOM) / 2;
      e.x -= 112 * dt;
      e.y += clamp((mid - e.y0) * 0.45, -40, 40) * dt;
    } },
    // obstacle: a tumbling ring boulder, slow and very tough
    boulder6: { w: 22, h: 20, hp: 6, score: 100, hazard: true, move: function (e, s, dt) {
      e.x -= 44 * dt;
      e.y = e.y0 + Math.sin(e.age * 0.9 + e.id) * 6;
    } },
    // ring surfer: rides round and round in loops while drifting left
    ringer6: { w: 20, h: 11, hp: 2, score: 150, hazard: false, move: function (e, s, dt, api) {
      const R = 24, a = e.age * 3;
      if (e.bx === undefined) e.bx = e.x;
      e.bx -= 50 * dt;
      e.x = e.bx - R * (1 - Math.cos(a));
      e.y = lane(e, s, api, R + 8) + R * Math.sin(a);
    } },
    // gas floater: pulses forward like a jellyfish and spits one aimed shot now and then
    jelly6: { w: 16, h: 18, hp: 2, score: 200, hazard: false, move: function (e, s, dt, api) {
      const p = Math.max(0, Math.sin(e.age * 3.2));
      e.x -= (26 + 70 * p * p) * dt;
      e.y = lane(e, s, api, 28) + Math.cos(e.age * 3.2) * 5 + Math.sin(e.age * 0.8) * 12;
      if (e.cd === undefined) e.cd = 1.4 + (e.id % 3) * 0.4;
      if (e.x < s.w - 8) e.cd -= dt;
      if (e.cd <= 0 && e.x > s.player.x + 50) { e.cd = 2.6; api.aim(s, e, 105); }
    } },
    // ring turret: crawls along on a chunk of ice and fires two-shot spreads
    turret6: { w: 20, h: 18, hp: 4, score: 300, hazard: false, move: function (e, s, dt, api) {
      e.x -= 40 * dt;
      e.y = e.y0 + Math.sin(e.age) * 4;
      if (e.cd === undefined) e.cd = 1.2;
      if (e.x < s.w - 10) e.cd -= dt;
      if (e.cd <= 0 && e.x > s.player.x + 60) {
        e.cd = 2.3;
        const a = Math.atan2(s.player.y - e.y, s.player.x - e.x);
        api.fire(s, e, Math.cos(a - 0.2) * 120, Math.sin(a - 0.2) * 120);
        api.fire(s, e, Math.cos(a + 0.2) * 120, Math.sin(a + 0.2) * 120);
      }
    } },
    // kamikaze: flies in, hangs while it lines you up, then dashes at where you were
    diver6: { w: 22, h: 11, hp: 2, score: 250, hazard: false, move: function (e, s, dt, api) {
      if (!e.st) {                                   // fly in
        e.x -= 125 * dt;
        if (e.x <= s.w - 46) { e.st = 1; e.hold = 0.75; }
      } else if (e.st === 1) {                       // hang, creeping toward the player's height
        e.y += clamp(s.player.y - e.y, -30 * dt, 30 * dt);
        e.hold -= dt;
        if (e.hold <= 0) {
          const time = (e.x - s.player.x) / 140;
          e.st = 2;
          e.dy = time > 0 ? clamp((s.player.y - e.y) / time, -70, 70) : 0;
        }
      } else {                                       // dash
        e.x -= 140 * dt;
        e.y = clamp(e.y + e.dy * dt, api.TOP + 6, s.h - api.BOTTOM - 6);
      }
    } },
  };

  // ---- sprites: character grids, '.' empty, facing left, lit from the top-left ----
  function flip(row) { return row.split('').reverse().join(''); }
  function mirrorX(rows) { return rows.map(function (r) { return r + flip(r); }); }           // left half -> full
  function mirrorY(rows, mid) {                                                               // top half -> full
    return rows.concat(mid || [], rows.slice().reverse());
  }
  // swap palette keys in the right-hand / lower part so the far side falls into shadow
  function shadeFrom(rows, col, row, map) {
    return rows.map(function (r, y) {
      return r.split('').map(function (ch, x) { return (x >= col || y >= row) && map[ch] ? map[ch] : ch; }).join('');
    });
  }

  // A lumpy ball of ring rock, shaded as a sphere and pocked with craters; `turn`
  // rotates the lumps and craters for the second (tumbling) frame.
  function boulder(turn) {
    const w = 22, h = 20, cx = 10.5, cy = 9.5, rows = [];
    const craters = [[-3.5, -2.5, 2.3], [3.5, 3, 2.6], [4, -4, 1.5], [-4.5, 4.5, 1.4]].map(function (c) {
      const co = Math.cos(turn), si = Math.sin(turn);
      return [c[0] * co - c[1] * si, c[0] * si + c[1] * co, c[2]];
    });
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) {
        const dx = (x - cx) / 11.6, dy = (y - cy - 0.4) / 11.3, th = Math.atan2(dy, dx) + turn;
        const edge = 0.93 + 0.07 * Math.sin(3 * th) + 0.04 * Math.sin(5 * th + 1);
        const d = Math.hypot(dx, dy) / edge;
        if (d > 1) { row += '.'; continue; }
        const nz = Math.sqrt(1 - d * d);
        const lum = (-dx * 0.55 - dy * 0.65) / edge + nz * 0.5;
        let ch = lum > 0.98 ? 'W' : lum > 0.38 ? 'I' : lum > -0.05 ? 'i' : 'd';
        for (const c of craters) {
          const qx = x - cx - c[0], qy = y - cy - c[1], q = Math.hypot(qx, qy);
          if (q <= c[2]) ch = qx + qy < -c[2] * 0.4 ? 'd' : 'i';                    // shadowed near wall
          else if (q <= c[2] + 1 && qx + qy > c[2] * 0.9 && ch !== 'd') ch = 'W';   // lit far rim
        }
        if (ch === 'I' && (x * 7 + y * 13) % 23 === 0) ch = 'C';                    // flecks of ice
        row += ch;
      }
      rows.push(row);
    }
    return rows;
  }

  const JELLY_DOME = [
    '.....PPP',
    '...PPLLL',
    '..PLLLLP',
    '.PLWLPPP',
    '.PLLPPPP',
    'PLLPPEEP',
    'PLPPPEDP',
    'PPPPPPPP',
    'pPPPPPPP',
    'ppPpPPpP',
    '.ppppppp',
  ];
  const DIVER_TOP = [
    '.............rr.......',
    '............rRRr....d.',
    '.......rRRRRRRRRr..dd.',
    '....HRRRRRRRRRRRRrdd..',
    '..HHRRWWRRRRRRRRRrrOO.',
  ];

  const sprites = {
    shard6: {
      palette: { W: '#f4fbff', I: '#a8e4ff', i: '#5aa8e0', d: '#2f5e9a' },
      rows: [
        '.........WW.',
        '.......WWIi.',
        '.....WWIIii.',
        '...WWIIIiid.',
        '..WIWIIiidd.',
        '.WIIIIiiidd.',
        'WIIIIiiidd..',
        '.IIiiiddd...',
        '..iiiddd....',
        '...ddd......',
      ],
    },
    boulder6: {
      palette: { W: '#f4ead0', I: '#cdb98a', i: '#96805c', d: '#58483a', C: '#c8ecff' },
      rows: boulder(0),
      alt: boulder(Math.PI / 2),
    },
    ringer6: {
      palette: { G: '#7ef0c0', g: '#2f9a86', H: '#d8fff0', E: '#f6f6fb', P: '#1b1230',
        B: '#f0c05a', b: '#a8702a', W: '#fff2c0', O: '#ff8a2e', Y: '#fff6c8' },
      rows: [
        '.......GGGG.........',
        '.....HHGGGGg........',
        '....HGEEGGGGg.......',
        '....GGEPGGGGg.......',
        '.....GGGGGGgg.......',
        '......gGGGgg...g....',
        '..BBBBBBBBBBBBBBBB..',
        '.BWWWBBBBBBBBBBBBbbO',
        'BBBBBBBBBBBBBBBBbbOY',
        '.bbbbbbbbbbbbbbbbbO.',
        '....bbbbbbbbbbb.....',
      ],
      alt: [
        '.......GGGG.........',
        '.....HHGGGGg........',
        '....HGEEGGGGg.......',
        '....GGEPGGGGg.......',
        '.....GGGGGGgg..g....',
        '......gGGGgg........',
        '..BBBBBBBBBBBBBBBB..',
        '.BWWWBBBBBBBBBBBBbb.',
        'BBBBBBBBBBBBBBBBbbOO',
        '.bbbbbbbbbbbbbbbbb..',
        '....bbbbbbbbbbb.....',
      ],
    },
    jelly6: {
      palette: { P: '#f08ac8', p: '#a8427e', L: '#ffc8ec', W: '#fff4fb', E: '#f6f6fb', D: '#1b1230', m: '#6e2a5a' },
      rows: shadeFrom(mirrorX(JELLY_DOME.concat([
        '.p.p..p.',
        '.p.p..p.',
        '.p..p.p.',
        '..p.p..p',
        '..p.p..p',
        '.p..p.p.',
        '.p...p..',
      ])), 11, 99, { L: 'P', W: 'P', P: 'p', p: 'm' }),
      alt: shadeFrom(mirrorX(JELLY_DOME.concat([
        '.p.p..p.',
        '..pp..p.',
        '..p.p..p',
        '..p.p..p',
        '.p.p..p.',
        '.p.p..p.',
        '..p..p..',
      ])), 11, 99, { L: 'P', W: 'P', P: 'p', p: 'm' }),
    },
    turret6: {
      palette: { S: '#c8cee2', s: '#7a8098', D: '#3e4258', W: '#f6f6fb', R: '#e8405a', Y: '#ffd95a',
        I: '#a8e4ff', i: '#5aa8e0', d: '#2f5e9a' },
      rows: [
        '........SSSSSS......',
        '......SSWWSSSSs.....',
        '.....SWWSSRRSSss....',
        'sSSSSSSSSRYYRSsss...',
        'DDDDDSSSSSRRSSsss...',
        '.....SSSSSSSSSsss...',
        'sSSSSSSSSSSSSssss...',
        'DDDDDsSSSSSSsssss...',
        '.....sssssssssss....',
        '.......DDDDDDD......',
        '..IIIIIIIIIIIIIIII..',
        '.IWWWIIIIIIIIIIIIii.',
        'IWWIIIIIIIIiIIIIiiid',
        'IIIIIIiIIIIIIIIiiiid',
        '.IIIIIIIIIIIIiiiiidd',
        '..iiIIIIIIiiiiiiidd.',
        '....iiiiiiiiidddd...',
        '......dddddd........',
      ],
      alt: [
        '........SSSSSS......',
        '......SSWWSSSSs.....',
        '.....SWWSSYYSSss....',
        'sSSSSSSSSYWWYSsss...',
        'DDDDDSSSSSYYSSsss...',
        '.....SSSSSSSSSsss...',
        'sSSSSSSSSSSSSssss...',
        'DDDDDsSSSSSSsssss...',
        '.....sssssssssss....',
        '.......DDDDDDD......',
        '..IIIIIIIIIIIIIIII..',
        '.IWWWIIIIIIIIIIIIii.',
        'IWWIIIIIIIIiIIIIiiid',
        'IIIIIIiIIIIIIIIiiiid',
        '.IIIIIIIIIIIIiiiiidd',
        '..iiIIIIIIiiiiiiidd.',
        '....iiiiiiiiidddd...',
        '......dddddd........',
      ],
    },
    diver6: {
      palette: { R: '#ff6a3a', r: '#a8301e', H: '#ffd0a0', W: '#f6f6fb', P: '#1b1230', d: '#5a1a2a',
        Y: '#ffe07a', O: '#74dcff', C: '#e8fbff' },
      rows: shadeFrom(mirrorY(DIVER_TOP, ['HHRRRRWPRRRRYYRRRrrOOC']), 99, 6, { H: 'r', R: 'r', r: 'd' }),
      alt: shadeFrom(mirrorY(DIVER_TOP, ['HHRRRRWPRRRRYYRRRrrOO.']), 99, 6, { H: 'r', R: 'r', r: 'd' }),
    },
  };

  // ---- scenery ------------------------------------------------------------------
  const HAZE = ['#4a200a', '#6e300e', '#964a14', '#b8641a', '#d68224', '#eba23c'];
  const DUST = ['#e2d0a4', '#b09c76', '#fff2c8'];
  // dunes: [x as a fraction of W, width, height] — none near the middle, where the rocket stands
  const DUNES = [[0.09, 96, 14], [0.31, 54, 6], [0.72, 60, 8], [0.9, 116, 18]];
  // pebbles: [x fraction, depth below the ground line, size]
  const PEBBLES = [[0.04, 30, 7], [0.14, 14, 5], [0.22, 34, 9], [0.3, 20, 6], [0.38, 8, 5], [0.44, 28, 8],
    [0.53, 16, 6], [0.58, 36, 7], [0.95, 12, 6], [0.97, 32, 8], [0.49, 6, 4], [0.18, 5, 4]];

  function dune(ctx, x, gy, w, h) {
    const layers = Math.ceil(h / 2);
    for (let k = 0; k < layers; k++) {
      const f = Math.sqrt(1 - Math.pow(k / layers, 2));          // rounded profile
      const lw = Math.max(6, Math.round(w * f)), lx = Math.round(x - lw * 0.55);
      ctx.fillStyle = '#3e1c08'; ctx.fillRect(lx, gy - (k + 1) * 2, lw, 2);
      ctx.fillStyle = '#7a4212'; ctx.fillRect(lx, gy - (k + 1) * 2, Math.max(2, Math.round(lw * 0.3)), 1);   // lit crest
    }
  }

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t, D = env.duration;
      // Jupiter shrinks away behind (radius in steps of 4, so few sizes are ever drawn)
      const jr = Math.max(20, 60 - 4 * Math.floor(t / 3.5)), jx = 46 - t * 4.5;
      if (jx > -jr * 1.2) env.drawPlanet('JUPITER', jr, jx, H * 0.6, true);
      // Saturn swings in ahead and grows through the second half
      const u = (t - D / 2) / (D / 2);
      if (u > 0) {
        const sr = 12 + 4 * Math.min(8, Math.floor(u * 9));
        env.drawPlanet('SATURN', sr, W + 40 - Math.min(1, u * 1.15) * (W * 0.3 + 40), H * 0.4);
      }
      // a faint slanted band of ring dust streaming past, thicker as the rings near
      const n = Math.round(26 + 44 * clamp(t / D, 0, 1));
      for (let i = 0; i < n; i++) {
        const speed = 34 + (i % 5) * 15;
        const x = W + 6 - ((i * 97.3 + t * speed) % (W + 12));
        const y = H * 0.52 + (x - W / 2) * 0.16 + ((i * 53) % 61) - 30;
        ctx.globalAlpha = 0.22 + (i % 3) * 0.1;
        ctx.fillStyle = DUST[i % 3];
        ctx.fillRect(Math.round(x), Math.round(y), 1 + (i % 4 === 0 ? 1 : 0), 1);
      }
      ctx.globalAlpha = 1;
    },

    // Titan: where the level ends and the next one lifts off.
    // env: { W, H, gy, cam, clock, lifted, drawPlanet }. The rocket stands at W/2 on gy.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam;
      const air = Math.max(0, 1 - cam / 230);         // the haze thins out into space
      if (air > 0) {
        ctx.globalAlpha = air;
        const band = Math.ceil(H / HAZE.length);
        HAZE.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * band, W, band); });
      }
      // Saturn: a ghost through the haze, sharp once above it
      ctx.globalAlpha = 0.26 + 0.74 * (1 - air);
      env.drawPlanet('SATURN', 22, W * 0.24, H * 0.3 + cam * 0.15);
      if (air > 0) {                                  // drifting streaks of haze, high in the sky
        ctx.fillStyle = '#f6c06a';
        for (let i = 0; i < 7; i++) {
          const y = Math.round(H * (0.08 + i * 0.07) + cam * 0.5);
          if (y > gy - 40) continue;
          const lw = 60 + (i * 37) % 80;
          const x = ((i * 131 + env.clock * (3 + i % 3)) % (W + lw)) - lw;
          ctx.globalAlpha = air * (0.12 + (i % 3) * 0.06);
          ctx.fillRect(Math.round(x), y, lw, 2); ctx.fillRect(Math.round(x) + 10, y + 2, lw - 24, 1);
        }
      }
      ctx.globalAlpha = 1;
      if (gy >= H) return;

      DUNES.forEach(function (d) { dune(ctx, Math.round(W * d[0]), gy, d[1], d[2]); });
      ctx.fillStyle = '#8a4a14'; ctx.fillRect(0, gy, W, H - gy);        // icy orange sand
      ctx.fillStyle = '#c47a2c'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#6e380e'; ctx.fillRect(0, gy + 10, W, H - gy - 10);
      ctx.fillStyle = '#522808'; ctx.fillRect(0, gy + 26, W, H - gy - 26);
      for (let i = 0; i < 14; i++) {                                    // wind ripples
        ctx.fillStyle = i % 2 ? '#a05c1c' : '#5e300c';
        ctx.fillRect(Math.round(W * ((i * 0.173 + 0.03) % 1)), gy + 5 + (i * 11) % 36, 14 + (i * 7) % 16, 1);
      }

      // methane lake with a pale shoreline
      const lx = Math.round(W * 0.63), lw = Math.round(W * 0.26), ly = gy + 12;
      ctx.fillStyle = '#e8c890';
      ctx.fillRect(lx + 6, ly - 1, lw - 12, 1); ctx.fillRect(lx + 2, ly, lw - 4, 2);
      ctx.fillRect(lx - 1, ly + 2, lw + 2, 9); ctx.fillRect(lx + 3, ly + 11, lw - 6, 2);
      ctx.fillStyle = '#1a1210';
      ctx.fillRect(lx + 6, ly, lw - 12, 2); ctx.fillRect(lx + 1, ly + 2, lw - 2, 8); ctx.fillRect(lx + 5, ly + 10, lw - 10, 2);
      ctx.fillStyle = '#3a2618'; ctx.fillRect(lx + 1, ly + 7, lw - 2, 3); ctx.fillRect(lx + 5, ly + 10, lw - 10, 1);
      ctx.fillStyle = '#b8743a';                                        // the sky glinting off it
      for (let i = 0; i < 5; i++) {
        const gx = lx + 8 + ((i * 0.23 * lw + Math.floor(env.clock * 2 + i) % 3 * 2) % (lw - 26));
        ctx.fillRect(Math.round(gx), ly + 2 + (i * 2) % 7, 6 + (i % 2) * 4, 1);
      }

      PEBBLES.forEach(function (p) {                                    // rounded ice pebbles
        const x = Math.round(W * p[0]), y = gy + p[1], sz = p[2], hh = Math.max(2, Math.round(sz * 0.5));
        ctx.fillStyle = '#2e1606'; ctx.fillRect(x + 1, y + hh + 1, sz, 1);            // shadow
        ctx.fillStyle = '#b07a48'; ctx.fillRect(x + 1, y, sz - 2, 1); ctx.fillRect(x, y + 1, sz, hh - 1);
        ctx.fillRect(x + 1, y + hh, sz - 2, 1);
        ctx.fillStyle = '#e8c08a'; ctx.fillRect(x + 1, y + 1, Math.max(1, sz >> 1), 1); // highlight
      });
    },
  };

  const def = {
    number: 6, from: 'JUPITER', to: 'SATURN', title: 'THE RINGS OF SATURN', fromShort: 'JUPITER', toShort: 'SATURN',
    go: 'THREAD THE RINGS TO SATURN', reached: 'YOU REACHED SATURN',
    duration: 80, shot: '#ffd95a',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // ring ice first
      wave(3.5, 'shard6', [0.2, 0.8], 1),
      wave(6.5, 'shard6', [0.15, 0.5, 0.85], 0.6),
      // surfers
      wave(10, 'ringer6', [0.4]),
      wave(13, 'ringer6', [0.3, 0.7], 1.5),
      wave(16, 'shard6', [0.9, 0.1], 0.8),
      // boulders
      wave(18.5, 'boulder6', [0.5]),
      wave(21, 'ringer6', [0.25]),
      wave(22, 'shard6', [0.8, 0.6], 0.6),
      // floaters: the first thing that shoots
      wave(24.5, 'jelly6', [0.35]),
      wave(27, 'jelly6', [0.7]),
      wave(28, 'boulder6', [0.25]),
      wave(30, 'shard6', [0.1, 0.3, 0.9], 0.5),
      // turrets
      wave(32.5, 'turret6', [0.3]),
      wave(35, 'ringer6', [0.65, 0.35], 1.2),
      wave(37, 'jelly6', [0.55]),
      wave(38.5, 'heart', [0.5]),
      // divers, and the busier half
      wave(40.5, 'diver6', [0.3]),
      wave(42.5, 'diver6', [0.7, 0.2], 1),
      wave(44.5, 'shard6', [0.1, 0.9, 0.2, 0.8], 0.5),
      wave(46, 'jelly6', [0.5]),
      wave(47, 'turret6', [0.7]),
      wave(48, 'ringer6', [0.3, 0.5], 1.2),
      wave(50, 'jelly6', [0.2, 0.8], 1),
      wave(52, 'boulder6', [0.45]),
      wave(52.5, 'diver6', [0.75]),
      wave(54.5, 'shard6', [0.85, 0.15, 0.75, 0.25], 0.45),
      wave(56.5, 'turret6', [0.25, 0.75], 1.5),
      wave(58, 'boulder6', [0.5]),
      wave(59, 'ringer6', [0.6, 0.3, 0.7], 1),
      wave(61, 'heart', [0.4]),
      wave(61.5, 'diver6', [0.2, 0.8, 0.5], 0.9),
      wave(64, 'jelly6', [0.3, 0.65], 0.8),
      wave(64.5, 'boulder6', [0.85]),
      wave(66.5, 'shard6', [0.1, 0.9, 0.2, 0.8, 0.3], 0.4),
      wave(68.5, 'ringer6', [0.4, 0.65], 1),
      wave(69, 'diver6', [0.25]),
      wave(71, 'diver6', [0.7, 0.3], 1),
      wave(72.5, 'shard6', [0.15, 0.85, 0.5], 0.4),
      wave(74, 'diver6', [0.5])
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
