// Space Flying — level 4: the Moon to Mars. A small step up from level 1, and the
// first time something shoots back (the gunner, second half only). Its own cast:
// three aliens and three obstacles. No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  function clampY(e, s, api, half) {
    e.y = Math.max(api.TOP + half, Math.min(s.h - api.BOTTOM - half, e.y));
  }

  const types = {
    // alien: a space jelly that swims in big lazy loops, surging and slowing
    weaver4: { w: 14, h: 14, hp: 1, score: 100, hazard: false, move: function (e, s, dt, api) {
      const a = e.age * 1.6 + e.id * 1.3;
      e.x -= (55 + 25 * Math.cos(a)) * dt;
      e.y = e.y0 + Math.sin(a) * 30;
      clampY(e, s, api, 7);
    } },
    // alien: a pincer that lunges at your height, then backs off to its lane, again and again
    diver4: { w: 16, h: 12, hp: 1, score: 150, hazard: false, move: function (e, s, dt, api) {
      e.x -= 85 * dt;
      const lunging = e.age % 2.6 < 1.2;
      const to = lunging ? s.player.y : e.y0, v = (lunging ? 70 : 50) * dt;
      e.y += Math.max(-v, Math.min(v, to - e.y));
      clampY(e, s, api, 6);
    } },
    // alien: flies in, parks near the right edge, takes slow aimed shots, then leaves
    gunner4: { w: 20, h: 16, hp: 2, score: 250, hazard: false, move: function (e, s, dt, api) {
      const parkX = s.w * 0.8 + ((e.id % 3) - 1) * 14;
      e.y = e.y0 + Math.sin(e.age * 1.5) * 10;
      clampY(e, s, api, 8);
      if (e.age >= 7) { e.x -= 100 * dt; return; }
      e.x = Math.max(parkX, e.x - 80 * dt);
      if (e.x > parkX) return;
      e.fire -= dt;
      if (e.fire <= 0) { e.fire = 2.4; api.aim(s, e, 90); }
    } },
    // obstacle: a small rock that bounces between the top and bottom of the playfield
    pebble4: { w: 10, h: 8, hp: 1, score: 50, hazard: true, move: function (e, s, dt, api) {
      if (!e.dir) e.dir = e.id % 2 ? 1 : -1;
      e.x -= 85 * dt;
      e.y += e.dir * 22 * dt;
      const top = api.TOP + 4, bottom = s.h - api.BOTTOM - 4;
      if (e.y < top) { e.y = top; e.dir = 1; }
      if (e.y > bottom) { e.y = bottom; e.dir = -1; }
    } },
    // obstacle: a big cracked rock; if it gets close in one piece it breaks into two pebbles
    boulder4: { w: 20, h: 16, hp: 3, score: 100, hazard: true, move: function (e, s, dt, api) {
      e.x -= 45 * dt;
      if (e.x >= s.w * 0.55) return;
      const n = s.spawned + s.born.length;            // the id the next piece will get
      api.spawn(s, 'pebble4', e.x - 3, e.y + (n % 2 ? 6 : -6));
      api.spawn(s, 'pebble4', e.x + 3, e.y + (n % 2 ? -6 : 6));
      e.hp = 0;
    } },
    // obstacle: a spiked mine, slow and tough, bobbing gently
    mine4: { w: 16, h: 16, hp: 4, score: 125, hazard: true, move: function (e, s, dt, api) {
      e.x -= 40 * dt;
      e.y = e.y0 + Math.sin(e.age * 0.9 + e.id) * 8;
      clampY(e, s, api, 8);
    } },
  };

  // Sprites: facing left, lit from the top-left.
  const sprites = {
    weaver4: {
      palette: { C: '#6fe0e8', c: '#2a8a9a', H: '#d6ffff', E: '#f6f6fb', P: '#1b1230', p: '#e86aa8', q: '#9a3a78' },
      rows: [
        '....cCCCCc....',
        '..cCHHCCCCc...',
        '.cCHHCCCCCCc..',
        '.CHHCCCCCCCCc.',
        'cCHCCCCCCCCCcc',
        'cCEECCCEECCCcc',
        'cCPECCCPECCCcc',
        'cCCCCCCCCCCccc',
        '.cCCCCCCCCccc.',
        '..cpccpccpcq..',
        '..p..p..p..q..',
        '..p..p..p..q..',
        '.p..p..p..q...',
        '.p..p..p..q...',
      ],
      alt: [
        '....cCCCCc....',
        '..cCHHCCCCc...',
        '.cCHHCCCCCCc..',
        '.CHHCCCCCCCCc.',
        'cCHCCCCCCCCCcc',
        'cCEECCCEECCCcc',
        'cCPECCCPECCCcc',
        'cCCCCCCCCCCccc',
        '.cCCCCCCCCccc.',
        '..cpccpccpcq..',
        '..p..p..p..q..',
        '...p..p..p..q.',
        '...p..p..p..q.',
        '..p..p..p..q..',
      ],
    },
    diver4: {
      palette: { R: '#f0643a', r: '#9a2a1e', H: '#ffc08a', E: '#f6f6fb', P: '#1b1230', O: '#ffd95a', B: '#5ad0ff' },
      rows: [
        '.HHRRRr.........',
        'HRRRRRRRRr......',
        '..rrRRRRRRRr....',
        '.....HRRRRRRRr..',
        '....HRREERRRRRrB',
        '...HRRRPERRRRRrO',
        '...RRRRPERRRRrrO',
        '....RRREERRRRrrB',
        '.....RRRRRRRrr..',
        '..RRRRRRRRrr....',
        'RRRRRRRRrr......',
        '.rrrrrr.........',
      ],
      alt: [
        '................',
        '.HHRRRr.........',
        'HRRRRRRRRRr.....',
        '..rrrHRRRRRRRr..',
        '....HRREERRRRRrO',
        '...HRRRPERRRRRrB',
        '...RRRRPERRRRrrB',
        '....RRREERRRRrrO',
        '..RRRRRRRRRRrr..',
        'RRRRRRRRRrr.....',
        '.rrrrrr.........',
        '................',
      ],
    },
    gunner4: {
      palette: { S: '#c8cee2', s: '#8a90a8', W: '#f6f6fb', D: '#4a4e68', G: '#5ee66a', g: '#2a9a48', H: '#b6ffb0',
        R: '#e8405a', Y: '#ffd95a' },
      rows: [
        '........sSSSSs......',
        '......sSSWWSSSSs....',
        '.....SSWWSSSSSSSs...',
        '....SSWSSSSSSSSSSs..',
        '....SSGGGGGGgSSSSs..',
        '...SSGGHHGGGGgSSSss.',
        '...SSGHGGGGGggSSSss.',
        'YDDDDDDDDSSSSSSSSsss',
        'YDDDDDDDDSSSSSSSssss',
        '...SSSSSSSSSSSSSsss.',
        '...sSSRSSSYSSSRssss.',
        '....sSSSSSSSSsssss..',
        '.....sssssssssss....',
        '......DD.....DD.....',
        '.....DD.......DD....',
        '....DDD.......DDD...',
      ],
      alt: [
        '........sSSSSs......',
        '......sSSWWSSSSs....',
        '.....SSWWSSSSSSSs...',
        '....SSWSSSSSSSSSSs..',
        '....SSGGGGGGgSSSSs..',
        '...SSGGHHGGGGgSSSss.',
        '...SSGHGGGGGggSSSss.',
        'RDDDDDDDDSSSSSSSSsss',
        'RDDDDDDDDSSSSSSSssss',
        '...SSSSSSSSSSSSSsss.',
        '...sSSYSSSRSSSYssss.',
        '....sSSSSSSSSsssss..',
        '.....sssssssssss....',
        '......DD.....DD.....',
        '.....DD.......DD....',
        '....DDD.......DDD...',
      ],
    },
    pebble4: {
      palette: { O: '#c9683a', o: '#7a3420', H: '#f0a070', d: '#5a2414' },
      rows: [
        '..oOOOo...',
        '.OHHOOOOo.',
        'OHOOOdOOOo',
        'OOOOOOOOoo',
        'oOOdOOOOoo',
        '.oOOOOOooo',
        '..ooOOooo.',
        '....oooo..',
      ],
    },
    boulder4: {
      palette: { O: '#c9683a', o: '#7a3420', H: '#f0a070', d: '#4a1c10', L: '#e0854e' },
      rows: [
        '......oOOOOOOo......',
        '....oOLHHOOOdOOo....',
        '...OLHHOOOOOdOOOOo..',
        '..OLHOOOOOOddLOOOOo.',
        '.OLHOOOOOOOdLOOOOOo.',
        '.OHOOOOdOOddOOOOOOoo',
        'OLOOOOOOOOdLOOOdOOoo',
        'OOOOOOOOOddOOOOOOOoo',
        'OOOOdOOOOdLOOOOOOooo',
        'oOOOOOOOddOOOOOOOooo',
        'oOOOOOOOdLOOOOdOoooo',
        '.oOOOOOddOOOOOOoooo.',
        '.oOOOOOdLOOOOOooooo.',
        '..oOOOOdOOOOooooo...',
        '...ooOOOdOoooooo....',
        '.....oooooooo.......',
      ],
    },
    mine4: {
      palette: { D: '#5a6078', d: '#2e3248', H: '#aab2cc', S: '#d6d8e2', s: '#8a90a8', R: '#e8405a', r: '#8a1e34', Y: '#ffd95a' },
      rows: [
        '.......SS.......',
        '.S.....Ss.....s.',
        '..S..HDDDDd..s..',
        '...HHDDDDDDdd...',
        '...HHDDDDDDDd...',
        '..HHDDDRRDDDdd..',
        '..HDDDRYRRDDdd..',
        'SSDDDDRRRrDDddss',
        'SsDDDDRRrrDDddss',
        '..DDDDDrrDDddd..',
        '..DDDDDDDDdddd..',
        '...DDDDDDdddd...',
        '....dDDddddd....',
        '..s..dddddd..s..',
        '.s.....ss.....s.',
        '.......ss.......',
      ],
      alt: [
        '.......SS.......',
        '.S.....Ss.....s.',
        '..S..HDDDDd..s..',
        '...HHDDDDDDdd...',
        '...HHDDDDDDDd...',
        '..HHDDDrrDDDdd..',
        '..HDDDrRrrDDdd..',
        'SSDDDDrrrrDDddss',
        'SsDDDDrrrrDDddss',
        '..DDDDDrrDDddd..',
        '..DDDDDDDDdddd..',
        '...DDDDDDdddd...',
        '....dDDddddd....',
        '..s..dddddd..s..',
        '.s.....ss.....s.',
        '.......ss.......',
      ],
    },
  };

  const SKY = ['#3a1c14', '#6a3420', '#9a5630', '#c47a44', '#dc9c5c', '#ecb878'];
  // [x as a fraction of W, depth below the ground line, width]
  const STONES = [[0.05, 9, 9], [0.13, 24, 14], [0.22, 6, 6], [0.3, 33, 10], [0.38, 14, 8], [0.57, 28, 12],
    [0.64, 8, 7], [0.72, 20, 16], [0.81, 36, 9], [0.88, 11, 11], [0.95, 27, 7], [0.46, 38, 13]];
  // boulders standing on the ground line, away from the rocket: [x fraction, width, height]
  const BOULDERS = [[0.09, 12, 7], [0.27, 8, 4], [0.7, 10, 6], [0.9, 16, 9]];
  const DUNES = [[0.02, 0.2, 5], [0.3, 0.12, 3], [0.6, 0.16, 4], [0.84, 0.18, 6]];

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
      const mx = 34 - t * 14;                                     // the Moon falls behind...
      if (mx > -60) env.drawPlanet('MOON', 46, mx, H * 0.58, true);
      const ex = W * 0.3 - t * 5;                                 // ...and far-off Earth with it
      if (ex > -12 && t < 30) env.drawPlanet('EARTH', 6, ex, H * 0.3, true);
      const u = Math.min(1.2, (t - (env.duration - 26)) / 26);    // Mars grows ahead
      if (u > 0) {
        const r = 16 + 4 * Math.floor(Math.min(1, u) * 8);        // in steps, so few sizes are ever drawn
        const cx = W + 60 - u * (W * 0.3 + 60), cy = H * 0.46;
        env.drawPlanet('MARS', r, cx, cy);
        ctx.globalAlpha = 0.8;                                    // its two tiny moons
        ctx.fillStyle = '#a89888'; ctx.fillRect(Math.round(cx - r - 14), Math.round(cy - r * 0.5), 2, 2);
        ctx.fillStyle = '#7a6e66'; ctx.fillRect(Math.round(cx + r * 0.4), Math.round(cy - r - 10), 1, 1);
        ctx.globalAlpha = 1;
      }
    },

    // The landing site on Mars, and the launch site of level 3.
    // env: { W, H, gy, cam, clock, lifted, drawPlanet }. The rocket stands at W/2 on gy.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam;
      const air = Math.max(0, 1 - cam / 230);                     // thin butterscotch sky
      if (air > 0) {
        ctx.globalAlpha = air * 0.9;
        const band = Math.ceil(H / SKY.length);
        SKY.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * band, W, band); });
        const sx = Math.round(W * 0.24), sy = Math.round(H * 0.22 + cam * 0.5);   // a small pale sun
        ctx.fillStyle = '#ffe9c0'; ctx.fillRect(sx - 2, sy - 3, 4, 6); ctx.fillRect(sx - 3, sy - 2, 6, 4);
      }
      ctx.globalAlpha = 1;
      env.drawPlanet('MOON', 3, W * 0.8, H * 0.2 + cam * 0.15);   // Phobos
      if (gy - 50 >= H) return;

      // far away: a shield volcano and a mesa, hazy
      ctx.fillStyle = '#a85a36';
      mound(ctx, W * 0.78, gy, W * 0.36, 34, 7, 0.22);
      ctx.fillStyle = '#b86a40';
      mound(ctx, W * 0.78 - W * 0.03, gy - 30, W * 0.05, 3, 1, 1);  // sunlit rim of the caldera
      ctx.fillStyle = '#9a4e30';
      mound(ctx, W * 0.14, gy, W * 0.16, 16, 2, 0.8);
      ctx.fillStyle = '#b86a40'; ctx.fillRect(Math.round(W * 0.14 - W * 0.064), gy - 16, Math.round(W * 0.03), 16);
      // dunes along the horizon
      ctx.fillStyle = '#c2552c';
      DUNES.forEach(function (d) { mound(ctx, W * (d[0] + d[1] / 2), gy, W * d[1], d[2], 3, 0.4); });
      if (gy >= H) return;

      ctx.fillStyle = '#b8472a'; ctx.fillRect(0, gy, W, H - gy);  // rusty soil
      ctx.fillStyle = '#e07a48'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#9c3a22'; ctx.fillRect(0, gy + 18, W, H - gy - 18);
      ctx.fillStyle = '#8a301c'; ctx.fillRect(0, gy + 34, W, H - gy - 34);
      for (let i = 0; i < 9; i++) {                               // wind ripples
        ctx.fillStyle = i % 2 ? '#a84026' : '#cc6238';
        ctx.fillRect(Math.round(W * ((i * 0.137 + 0.04) % 1)), gy + 5 + (i * 7) % 12, Math.round(W * 0.07), 1);
      }
      STONES.forEach(function (c) {
        const x = Math.round(W * c[0]), y = gy + c[1];
        ctx.fillStyle = '#6a2416'; ctx.fillRect(x, y, c[2], 4); ctx.fillRect(x + 2, y - 1, c[2] - 4, 1);
        ctx.fillStyle = '#d87a4a'; ctx.fillRect(x + 1, y, Math.max(2, c[2] >> 1), 1);
      });
      BOULDERS.forEach(function (b) {
        const x = Math.round(W * b[0]);
        ctx.fillStyle = '#7a2c1a'; ctx.fillRect(x, gy - b[2] + 2, b[1], b[2]); ctx.fillRect(x + 2, gy - b[2], b[1] - 4, 2);
        ctx.fillStyle = '#e08a56'; ctx.fillRect(x + 1, gy - b[2] + 2, b[1] >> 1, 1); ctx.fillRect(x + 2, gy - b[2], (b[1] >> 1) - 1, 1);
        ctx.fillStyle = '#4a1810'; ctx.fillRect(x + 2, gy + 2, b[1] + 3, 1);
      });
    },
  };

  const def = {
    number: 4, from: 'THE MOON', to: 'MARS', title: 'MOON TO MARS', fromShort: 'MOON', toShort: 'MARS',
    go: 'FIGHT YOUR WAY TO MARS', reached: 'YOU REACHED MARS',
    duration: 70, shot: '#7dffb0',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // first half: nothing shoots; weavers, then pebbles, a mine, divers, a boulder
      wave(3.5, 'weaver4', [0.5]),
      wave(6.5, 'weaver4', [0.3, 0.7], 1.4),
      wave(11, 'pebble4', [0.4]),
      wave(13.5, 'weaver4', [0.65, 0.35], 1.2),
      wave(17, 'mine4', [0.5]),
      wave(19.5, 'pebble4', [0.2, 0.8], 1),
      wave(22.5, 'diver4', [0.3]),
      wave(25, 'weaver4', [0.25, 0.5, 0.75], 0.9),
      wave(28.5, 'boulder4', [0.6]),
      wave(30.5, 'diver4', [0.7, 0.3], 1.3),
      wave(33.5, 'pebble4', [0.5]),
      // second half: the gunner arrives, alone at first
      wave(36, 'gunner4', [0.35]),
      wave(38.5, 'weaver4', [0.7, 0.5], 1),
      wave(41, 'heart', [0.5]),
      wave(42, 'mine4', [0.25]),
      wave(43.5, 'diver4', [0.6, 0.4], 1.2),
      wave(46.5, 'gunner4', [0.7]),
      wave(48, 'pebble4', [0.3, 0.6], 0.8),
      wave(50.5, 'weaver4', [0.2, 0.45, 0.7], 0.8),
      wave(53.5, 'boulder4', [0.35]),
      wave(55, 'gunner4', [0.25, 0.75], 1.5),
      wave(58, 'diver4', [0.5, 0.3, 0.7], 0.9),
      wave(60.5, 'mine4', [0.65]),
      wave(61.5, 'weaver4', [0.3, 0.6], 0.8),
      wave(63.5, 'pebble4', [0.75, 0.25], 0.7),
      wave(65, 'gunner4', [0.5]),
      wave(66, 'diver4', [0.35, 0.65], 0.7)
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
