// Space Flying — level 3: Venus to the Moon, swinging back out past the blue Earth.
// Still gentle, and the first time anything shoots back: the spitter, slowly, and
// only in the second half. Its own cast: four aliens and three obstacles.
// No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  // The middle of a lane that leaves `room` pixels free above and below inside the playfield.
  function lane(e, s, api, room) {
    return clamp(e.y0, api.TOP + room, s.h - api.BOTTOM - room);
  }

  const types = {
    // alien: a puffy acid cloud from Venus that floats along, bobbing gently
    puff3: { w: 16, h: 12, hp: 1, score: 100, hazard: false, move: function (e, s, dt, api) {
      e.x -= 45 * dt;
      e.y = lane(e, s, api, 18) + Math.sin(e.age * 1.3 + e.id * 0.9) * 12;
    } },
    // alien: a one-eyed moon-hopper that bounces along in slow, even arcs
    hopper3: { w: 14, h: 14, hp: 1, score: 125, hazard: false, move: function (e, s, dt, api) {
      e.x -= 55 * dt;
      const floor = clamp(e.y0 + 22, api.TOP + 7 + 44, s.h - api.BOTTOM - 7);
      e.y = floor - Math.abs(Math.sin(e.age * 1.5 + e.id * 0.7)) * 44;
    } },
    // alien: shy. Flies in, stops and hides its eyes for two seconds, then scoots past
    peeker3: { w: 16, h: 12, hp: 2, score: 150, hazard: false, move: function (e, s, dt) {
      const stopX = s.w * 0.8 + ((e.id % 3) - 1) * 10;
      if (e.waited === undefined) e.waited = 0;
      if (e.x > stopX) { e.x = Math.max(stopX, e.x - 80 * dt); return; }
      if (e.waited < 2) {
        e.waited += dt;
        e.hiding = e.waited < 2;
        e.y = e.y0 + (e.hiding ? Math.floor(e.age * 8) % 2 : 0);     // a little shiver
        return;
      }
      e.x -= 100 * dt;
    } },
    // alien: the only one that shoots — one slow blob lobbed at you every three seconds
    spitter3: { w: 14, h: 12, hp: 2, score: 200, hazard: false, move: function (e, s, dt, api) {
      e.x -= 44 * dt;
      e.y = lane(e, s, api, 14) + Math.sin(e.age * 1.1 + e.id) * 8;
      if (e.spit === undefined) e.spit = 1.6;
      if (e.x > s.w - 8 || e.x < s.player.x + 60) return;           // not while off screen or nearly past you
      e.spit -= dt;
      if (e.spit <= 0) { e.spit = 3; api.aim(s, e, 80); }
    } },
    // obstacle: a slow moon rock, drifting a little up or down
    moonrock3: { w: 14, h: 12, hp: 2, score: 50, hazard: true, move: function (e, s, dt, api) {
      e.x -= 50 * dt;
      e.y = clamp(e.y + e.vy * dt, api.TOP + 6, s.h - api.BOTTOM - 6);
    } },
    // obstacle: a lost astronaut boot, tumbling along a lazy wave
    boot3: { w: 12, h: 12, hp: 1, score: 50, hazard: true, move: function (e, s, dt, api) {
      e.x -= 70 * dt;
      e.y = lane(e, s, api, 16) + Math.sin(e.age * 1.1 + e.id) * 10;
    } },
    // obstacle: the wreck of an old lunar probe, big, tough and very slow
    probe3: { w: 24, h: 14, hp: 3, score: 100, hazard: true, move: function (e, s, dt) { e.x -= 34 * dt; } },
  };

  // Sprites: facing left, lit from the top-left.
  const sprites = {
    puff3: {
      palette: { Y: '#f4d470', y: '#c08a34', H: '#fff6c8', E: '#f6f6fb', P: '#1b1230', M: '#8a4a1e', R: '#ff9a7a' },
      rows: [
        '...HHYY....YY...',
        '..HHYYYY.YYYYy..',
        '.HHYYYYYYYYYYYy.',
        'HHYYYYYYYYYYYYYy',
        'HYEEYYEEYYYYYYyy',
        'HYPEYYPEYYYYYYyy',
        'YRYYYYYYRYYYYyyy',
        'YYYMYYMYYYYYYyyy',
        '.YYYMMYYYYYYyyy.',
        '.yYYYYYYyYYyyyy.',
        '..yyYYyy.yyyyy..',
        '...yy.....yy....',
      ],
      alt: [
        '....HHY.....YY..',
        '..HHYYYY.YYYYYy.',
        '.HHYYYYYYYYYYYy.',
        'HHYYYYYYYYYYYYYy',
        'HYEEYYEEYYYYYYyy',
        'HYPEYYPEYYYYYYyy',
        'YRYYYYYYRYYYYyyy',
        'YYYMYYMYYYYYYyyy',
        '.YYYMMYYYYYYyyy.',
        '.yYYYYYYYYYyyyy.',
        '.yyYYYyy.yyYyyy.',
        '..yy.y....yy.y..',
      ],
    },
    hopper3: {
      palette: { V: '#a878f0', v: '#6238a8', H: '#dcc8ff', E: '#f6f6fb', P: '#1b1230', F: '#ffa040', f: '#b05a18', A: '#ffd95a' },
      rows: [
        '......A.......',
        '......v.......',
        '....vVVVVv....',
        '..vVHHVVVVVv..',
        '.vVHVVVVVVVVv.',
        '.VHEEEEVVVVVv.',
        'vVEEEEEEVVVVvv',
        'vVEPPEEEVVVVvv',
        'vVEPPEEEVVVVvv',
        '.VVEEEEVVVVVv.',
        '.vVVVVVVVVVvv.',
        '..vVVVVVVvvv..',
        '..FF.vvvv.FF..',
        '.FFf.....FFf..',
      ],
      alt: [
        '.....A........',
        '......v.......',
        '....vVVVVv....',
        '..vVHHVVVVVv..',
        '.vVHVVVVVVVVv.',
        '.VHEEEEVVVVVv.',
        'vVEEEEEEVVVVvv',
        'vVEEPPEEVVVVvv',
        'vVEEPPEEVVVVvv',
        '.VVEEEEVVVVVv.',
        '.vVVVVVVVVVvv.',
        '..vVVVVVVvvv..',
        '...FFvvvvFF...',
        '...Ff....Ff...',
      ],
    },
    peeker3: {
      palette: { B: '#5aa8f0', b: '#2a5aa8', H: '#c4e6ff', E: '#f6f6fb', P: '#1b1230', R: '#ff8aa8', h: '#ffd9a8' },
      rows: [
        '.....bBBBBBb....',
        '...bBHHBBBBBBb..',
        '..bBHHBBBBBBBBb.',
        '.bBHBBBBBBBBBBbb',
        '.BEEEBBEEEBBBBbb',
        '.BEPEBBEPEBBBBbb',
        '.BEPEBBEPEBBBBbb',
        '.BRRBBBBRRBBBbbb',
        '.bBBBBBBBBBBBbbb',
        '..bBBBBBBBBBbbb.',
        '...bbBBBBBbbbb..',
        '....bb.bb..bb...',
      ],
      alt: [
        '.....bBBBBBb....',
        '...bBHHBBBBBBb..',
        '..bBHHBBBBBBBBb.',
        '.bBHBBBBBBBBBBbb',
        '.hhhhBhhhhBBBBbb',
        '.hhhhBhhhhBBBBbb',
        '.BhhEBBhhEBBBBbb',
        '.BRRBBBBRRBBBbbb',
        '.bBBBBBBBBBBBbbb',
        '..bBBBBBBBBBbbb.',
        '...bbBBBBBbbbb..',
        '....bb.bb..bb...',
      ],
    },
    spitter3: {
      palette: { R: '#f07090', r: '#a83858', H: '#ffc8d6', E: '#f6f6fb', P: '#1b1230', T: '#ffd95a', t: '#c08a20', G: '#b6ff6a' },
      rows: [
        '.....rRRRRr...',
        '...rRHHRRRRr..',
        '..rRHHRRRRRRr.',
        '..RHEEERRRRRrr',
        '..RRPEERRRRRrr',
        'TTtRPEERRRRRrr',
        'TTtRRRRRRRRRrr',
        '..RRRRRRRRRrrr',
        '..rRRRRRRRRrrr',
        '...rRRRRRRrrr.',
        '....rrRRrrrr..',
        '.....r...r....',
      ],
      alt: [
        '.....rRRRRr...',
        '...rRHHRRRRr..',
        '..rRHHRRRRRRr.',
        '..RHEEERRRRRrr',
        '..RRPEERRRRRrr',
        'GTTtPEERRRRRrr',
        'GTTtRRRRRRRRrr',
        '..RRRRRRRRRrrr',
        '..rRRRRRRRRrrr',
        '...rRRRRRRrrr.',
        '....rrRRrrrr..',
        '....r.....r...',
      ],
    },
    moonrock3: {
      palette: { G: '#b8bccc', g: '#7a7e96', H: '#e8eaf4', d: '#55586e' },
      rows: [
        '....gGGGGg....',
        '..gGHHGGGGGg..',
        '.gGHHGGGddGGg.',
        '.GHGGGGdGGdGgg',
        'GHGGGGGGddGGgg',
        'GGGddGGGGGGGgg',
        'GGdGGdGGGGGggg',
        'gGGddGGGGdGggg',
        '.gGGGGGGGGggg.',
        '.gGGGGdGGgggg.',
        '..ggGGGGgggg..',
        '....gggggg....',
      ],
    },
    boot3: {
      spin: true,
      palette: { W: '#eceef6', w: '#a4a8be', H: '#ffffff', D: '#4a4e68', R: '#e8405a', B: '#5ab0ff' },
      rows: [
        '.....WWWWw..',
        '.....WHWWw..',
        '.....RRRRR..',
        '.....BBBBB..',
        '.....WHWWw..',
        '....WWHWWw..',
        '..WWWWWWWww.',
        '.WHHWWWWWWw.',
        'WHWWWWWWWWww',
        'WWWWWWWWWwww',
        'DDDDDDDDDDDD',
        'DD.DD.DDD.DD',
      ],
    },
    probe3: {
      palette: { O: '#e0b040', o: '#94701e', H: '#fff0a0', S: '#4a78c8', s: '#2a4680', L: '#9ac4f4', M: '#c8cee2', m: '#7a8098', D: '#3a3e58', R: '#e8405a' },
      rows: [
        '....MMMm................',
        '...MM..Mm......LSSsLSSs.',
        '...M....m......SSSsSSSs.',
        '...MMm..m...mmmLSSsLSS..',
        '....mMMmm...m..SSSsSS...',
        '....HHOOOOOOOo.LSSsL....',
        '...HHOOOOOOOOOommm......',
        '...HOODDDOOOOOOoo.......',
        'LSSmOODLDOOOROOoo.......',
        'SSSmOODDDOOOOOooo.......',
        '...oOOOOOOOOOOooo.......',
        '....ooOOOOOOoooo........',
        '...mm.mm....mm.mm.......',
        '..mm...m....m...mm......',
      ],
    },
  };

  // The landing site. Craters: [x as a fraction of W, depth below the ground line, width].
  const CRATERS = [[0.04, 12, 16], [0.15, 30, 26], [0.3, 20, 12], [0.4, 34, 18], [0.58, 12, 14], [0.66, 30, 30],
    [0.8, 16, 20], [0.9, 34, 14], [0.5, 24, 10]];
  // rocks standing on the ground line, away from the rocket: [x fraction, width, height]
  const ROCKS = [[0.06, 10, 5], [0.19, 6, 3], [0.37, 5, 3], [0.63, 7, 4], [0.76, 12, 7], [0.93, 8, 4]];
  // far hills on the horizon, clear of the rocket: [centre x fraction, width fraction, height]
  const HILLS = [[0.1, 0.3, 12], [0.8, 0.34, 16]];
  const SPECKS = [[0.02, 6], [0.11, 22], [0.23, 9], [0.27, 38], [0.35, 14], [0.46, 7], [0.48, 36], [0.55, 26],
    [0.61, 5], [0.72, 12], [0.78, 40], [0.86, 8], [0.95, 20], [0.98, 37]];

  // A stepped mound: `steps` slabs narrowing toward the top.
  function mound(ctx, cx, base, width, height, steps, top) {
    for (let i = 0; i < steps; i++) {
      const k = i / steps, w = Math.round(width * (1 - k * (1 - top)));
      const y0 = Math.round(base - height * (i + 1) / steps), y1 = Math.round(base - height * i / steps);
      ctx.fillRect(Math.round(cx - w / 2), y0, w, y1 - y0);
    }
  }

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t;
      const vx = 30 - t * 14;                                     // Venus falls behind...
      if (vx > -60) {
        env.drawPlanet('VENUS', 46, vx, H * 0.6, true);
        ctx.fillStyle = '#f4d470';                                // ...trailing a few wisps of its yellow cloud
        for (let i = 0; i < 4; i++) {
          ctx.globalAlpha = 0.28 - i * 0.05;
          ctx.fillRect(Math.round(vx + 54 + i * 17 + t * 3), Math.round(H * 0.6 - 26 + i * 15), 12 - i * 2, 2);
        }
        ctx.globalAlpha = 1;
      }
      const p = (t - 18) / 30;                                    // the blue Earth drifts past, small and far away
      if (p > 0 && p < 1) {
        const ex = W + 16 - p * (W + 32), ey = H * 0.28;
        env.drawPlanet('EARTH', 10, ex, ey, true);
        ctx.fillStyle = '#c8cee2';                                // with a speck beside it: where we are going
        ctx.fillRect(Math.round(ex + 22), Math.round(ey - 7), 2, 2);
      }
      const u = Math.min(1.2, (t - (env.duration - 24)) / 24);    // the Moon grows ahead
      if (u > 0) {
        const r = 14 + 4 * Math.floor(Math.min(1, u) * 8);        // in steps, so few sizes are ever drawn
        env.drawPlanet('MOON', r, W + 60 - u * (W * 0.3 + 60), H * 0.45);
      }
    },

    // The landing site on the Moon, and the launch site of level 4.
    // env: { W, H, gy, cam, clock, lifted, drawPlanet }. The rocket stands at W/2 on gy.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam;
      env.drawPlanet('EARTH', 16, W * 0.2, H * 0.3 + cam * 0.15);  // home, hanging in the black sky
      if (gy - 20 >= H) return;

      // far away: two rounded hills and a low ridge, with sunlit left shoulders
      HILLS.forEach(function (h) {
        ctx.fillStyle = '#6e7188';
        mound(ctx, W * h[0], gy, W * h[1], h[2], 4, 0.3);
        ctx.fillStyle = '#9093a8';
        for (let i = 0; i < 4; i++) {
          const w = W * h[1] * (1 - i / 4 * 0.7);
          ctx.fillRect(Math.round(W * h[0] - w / 2), Math.round(gy - h[2] * (i + 1) / 4), Math.max(3, Math.round(w * 0.22)), 1);
        }
      });
      ctx.fillStyle = '#7c7f96'; ctx.fillRect(0, gy - 2, W, 2);
      if (gy >= H) return;

      ctx.fillStyle = '#aeb1c0'; ctx.fillRect(0, gy, W, H - gy);  // grey regolith, darker with depth
      ctx.fillStyle = '#dcdee8'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#9c9fb2'; ctx.fillRect(0, gy + 20, W, H - gy - 20);
      ctx.fillStyle = '#8c8fa4'; ctx.fillRect(0, gy + 36, W, H - gy - 36);
      SPECKS.forEach(function (c, i) {                            // pebbles and dust
        ctx.fillStyle = i % 2 ? '#c8cad8' : '#7c7f96';
        ctx.fillRect(Math.round(W * c[0]), gy + c[1], 2, 1);
      });
      CRATERS.forEach(function (c) {                              // a dark bowl, shaded rim above, bright lip below
        const x = Math.round(W * c[0]), y = gy + c[1], w = c[2];
        ctx.fillStyle = '#6e7188'; ctx.fillRect(x, y, w, 4); ctx.fillRect(x + 3, y - 1, w - 6, 1);
        ctx.fillStyle = '#585b72'; ctx.fillRect(x + 2, y, w - 5, 2);
        ctx.fillStyle = '#e4e6f0'; ctx.fillRect(x + 3, y + 4, w - 6, 1); ctx.fillRect(x + w, y + 1, 1, 2);
      });
      ROCKS.forEach(function (b) {
        const x = Math.round(W * b[0]);
        ctx.fillStyle = '#74778e'; ctx.fillRect(x, gy - b[2] + 2, b[1], b[2]); ctx.fillRect(x + 2, gy - b[2], b[1] - 4, 2);
        ctx.fillStyle = '#e4e6f0'; ctx.fillRect(x + 1, gy - b[2] + 2, b[1] >> 1, 1); ctx.fillRect(x + 2, gy - b[2], (b[1] >> 1) - 1, 1);
        ctx.fillStyle = '#585b72'; ctx.fillRect(x + 2, gy + 2, b[1] + 3, 1);    // its long shadow
      });

      // a planted flag, well to the left of the rocket: stiff, because there is no wind
      const fx = Math.round(W * 0.27);
      ctx.fillStyle = '#e4e6f0'; ctx.fillRect(fx, gy - 20, 1, 21);
      ctx.fillStyle = '#3a78d8'; ctx.fillRect(fx + 1, gy - 20, 11, 7);
      ctx.fillStyle = '#2a58a8'; ctx.fillRect(fx + 1, gy - 14, 11, 1); ctx.fillRect(fx + 8, gy - 19, 1, 5);
      ctx.fillStyle = '#ffd95a';                                  // a yellow star on it
      ctx.fillRect(fx + 4, gy - 18, 3, 1); ctx.fillRect(fx + 5, gy - 19, 1, 3);
      ctx.fillStyle = '#585b72'; ctx.fillRect(fx - 1, gy + 1, 4, 1); ctx.fillRect(fx + 2, gy + 2, 14, 1);
      // boot prints leading from the flag toward the rocket
      for (let i = 0; i < 7; i++) {
        const px = fx + 8 + Math.round(i * W * 0.021), py = gy + 6 + (i % 2) * 4;
        ctx.fillStyle = '#74778e'; ctx.fillRect(px, py, 3, 1);
        ctx.fillStyle = '#e4e6f0'; ctx.fillRect(px, py + 1, 3, 1);
      }
    },
  };

  const def = {
    number: 3, from: 'VENUS', to: 'THE MOON', title: 'VENUS TO THE MOON', fromShort: 'VENUS', toShort: 'MOON',
    go: 'FLY BACK OUT TO THE MOON', reached: 'YOU REACHED THE MOON',
    duration: 66, shot: '#b6ff6a',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // first half: nothing shoots; puffs, a boot, hoppers, a moon rock, a peeker, the probe
      wave(3.5, 'puff3', [0.5]),
      wave(6.5, 'puff3', [0.3, 0.7], 1.5),
      wave(11, 'boot3', [0.4]),
      wave(13.5, 'puff3', [0.65, 0.35], 1.3),
      wave(17, 'hopper3', [0.5]),
      wave(19.5, 'moonrock3', [0.3]),
      wave(21.5, 'hopper3', [0.3, 0.7], 1.4),
      wave(25, 'peeker3', [0.5]),
      wave(27.5, 'boot3', [0.25, 0.75], 1.2),
      wave(30, 'probe3', [0.55]),
      wave(31.5, 'puff3', [0.3, 0.7], 1.2),
      // second half: the spitter arrives, alone at first
      wave(34.5, 'spitter3', [0.4]),
      wave(37, 'hopper3', [0.7, 0.3], 1.2),
      wave(40, 'heart', [0.5]),
      wave(41, 'moonrock3', [0.25]),
      wave(42.5, 'peeker3', [0.65]),
      wave(44.5, 'spitter3', [0.7]),
      wave(46, 'puff3', [0.2, 0.5, 0.8], 1),
      wave(49.5, 'boot3', [0.6, 0.3], 1),
      wave(52, 'spitter3', [0.3]),
      wave(53.5, 'hopper3', [0.6, 0.4], 1.1),
      wave(55.5, 'probe3', [0.3]),
      wave(56.5, 'peeker3', [0.7]),
      wave(58, 'puff3', [0.35, 0.65], 1),
      wave(60, 'moonrock3', [0.5]),
      wave(61, 'spitter3', [0.25]),
      wave(62, 'boot3', [0.7])
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
