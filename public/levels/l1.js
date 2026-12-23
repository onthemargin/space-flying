// Space Flying — level 1: Earth to Mercury. The easy opener, and the reference
// for how a level file is put together: its own aliens and obstacles (rules and
// sprites), the scripted arrivals, and the scenery. No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const SF = node ? require('../sprites.js') : root.SF;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  const types = {
    // slow, weaves up and down
    drifter: { w: 18, h: 14, hp: 1, score: 100, hazard: false, move: function (e, s, dt) {
      e.x -= 42 * dt;
      e.y = e.y0 + Math.sin(e.age * 2.2) * 14;
    } },
    // quicker, drifts toward your height
    swooper: { w: 18, h: 10, hp: 1, score: 150, hazard: false, move: function (e, s, dt) {
      e.x -= 95 * dt;
      e.y += Math.max(-40 * dt, Math.min(40 * dt, s.player.y - e.y));
    } },
    // obstacle: tumbling debris
    junk: { w: 12, h: 12, hp: 2, score: 50, hazard: true, move: function (e, s, dt) {
      e.x -= 62 * dt;
      e.y += e.vy * dt;
    } },
    // obstacle: slow and tough
    satellite: { w: 26, h: 10, hp: 3, score: 75, hazard: true, move: function (e, s, dt) { e.x -= 36 * dt; } },
  };

  const SKY = ['#16235f', '#1f3a8f', '#2c5cc4', '#4a86e0', '#79b4f2', '#a9d8fb'];
  const CLOUDS = [[0.12, 70, 34], [0.7, 48, 46], [0.86, 110, 28], [0.3, 130, 40]];
  const GLOW = ['#a8327a', '#f0524a', '#ff9a2e', '#ffd95a', '#fff6c8'];
  const SUN = [[48, '#ff9a2e', 0.12], [41, '#ff9a2e', 0.25], [34, '#ffae34', 1], [28, '#ffdd68', 1], [20, '#fff6c8', 1]];
  const RIDGES = [[0.03, 30, 5], [0.3, 22, 3], [0.68, 34, 6], [0.88, 26, 4]];
  const CRATERS = [[0.08, 10, 30], [0.27, 26, 44], [0.62, 8, 22], [0.74, 30, 52], [0.92, 14, 26], [0.45, 34, 18]];

  const scene = {
    // Where the journey starts. env: { W, H, gy, cam, clock, lifted, drawPlanet }.
    // gy is the ground line; cam is how far the camera has climbed above the pad.
    origin: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam;
      const air = Math.max(0, 1 - cam / 230);         // the sky thins out into space
      if (air > 0) {
        ctx.globalAlpha = air;
        const band = Math.ceil(H / SKY.length);
        SKY.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * band, W, band); });
        ctx.fillStyle = '#eef6ff';
        CLOUDS.forEach(function (c) {
          const y = Math.round(c[1] + cam * 0.6), x = Math.round(W * c[0]);
          ctx.fillRect(x, y, c[2], 5); ctx.fillRect(x + 6, y - 4, c[2] - 14, 4);
        });
        ctx.globalAlpha = 1;
      }
      if (gy >= H) return;
      ctx.fillStyle = '#2f8f4a'; ctx.fillRect(0, gy, W, H - gy);
      ctx.fillStyle = '#237a3c'; ctx.fillRect(0, gy + 7, W, H - gy);
      ctx.fillStyle = '#8a90a8'; ctx.fillRect(Math.round(W / 2) - 32, gy, 64, 4);           // pad, flush with the ground line
      ctx.fillStyle = '#5a5f7a';                                                           // tower
      const tx = Math.round(W / 2) - 30;
      ctx.fillRect(tx, gy - 54, 4, 54); ctx.fillRect(tx + 10, gy - 54, 2, 54);
      for (let i = 0; i < 6; i++) ctx.fillRect(tx, gy - 54 + i * 9, 12, 2);
      if (!env.lifted) ctx.fillRect(tx + 12, gy - 40, 8, 2);                                // arm
    },

    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H;
      const ex = 24 - env.t * 16;                                 // Earth falls behind
      if (ex > -70) env.drawPlanet('EARTH', 64, ex, H * 0.6, true);
      const u = Math.max(0, (env.t - (env.duration - 26)) / 26);  // heading sunward: a glow creeps in from the right
      if (u > 0) {
        for (let i = 0; i < 5; i++) {
          ctx.globalAlpha = 0.05 * u * (i + 1);
          ctx.fillStyle = GLOW[i];
          ctx.fillRect(Math.round(W - (5 - i) * 9 * u), 0, Math.ceil((5 - i) * 9 * u), H);
        }
        ctx.globalAlpha = 1;
        env.drawPlanet('MERCURY', 40, W + 46 - Math.min(1.2, u) * (W * 0.28 + 46), H * 0.42, true);
      }
    },

    // Where the level ends, and where the next one lifts off. Same env as origin.
    // The rocket stands on the ground line at the middle of the screen.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy;
      // the Sun, three times the size it looks from Earth, low over the horizon
      const sx = Math.round(W * 0.2), sy = Math.round(H * 0.34 + env.cam * 0.15);
      SUN.forEach(function (d) {                                  // glow, then the disc, brightest in the middle
        ctx.globalAlpha = d[2]; ctx.fillStyle = d[1];
        for (let y = -d[0]; y < d[0]; y += 2) {
          const half = Math.round(Math.sqrt(d[0] * d[0] - (y + 1) * (y + 1)));
          ctx.fillRect(sx - half, sy + y, half * 2, 2);
        }
      });
      ctx.globalAlpha = 1;
      if (gy >= H) return;
      ctx.fillStyle = '#8a7f78'; ctx.fillRect(0, gy, W, H - gy);  // sun-baked rock
      ctx.fillStyle = '#c9bdb0'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#756a66'; ctx.fillRect(0, gy + 22, W, H - gy - 22);
      RIDGES.forEach(function (c) {                               // crater rims standing on the horizon
        const x = Math.round(W * c[0]);
        ctx.fillStyle = '#6a605c'; ctx.fillRect(x, gy - c[2], c[1], c[2]);
        ctx.fillStyle = '#c9bdb0'; ctx.fillRect(x, gy - c[2], Math.round(c[1] * 0.4), 1);
        ctx.fillStyle = '#6a605c'; ctx.fillRect(x + 3, gy - c[2] - 2, c[1] - 8, 2);
      });
      CRATERS.forEach(function (c) {
        const x = Math.round(W * c[0]), y = gy + c[1];
        ctx.fillStyle = '#5a504e'; ctx.fillRect(x, y, c[2], 4); ctx.fillRect(x + 3, y - 1, c[2] - 6, 1);
        ctx.fillStyle = '#c9bdb0'; ctx.fillRect(x + 3, y + 4, c[2] - 6, 1);
      });
    },
  };

  const def = {
    number: 1, from: 'EARTH', to: 'MERCURY', title: 'EARTH TO MERCURY', fromShort: 'EARTH', toShort: 'MERCURY',
    go: 'FLY SUNWARD TO MERCURY', reached: 'YOU REACHED MERCURY',
    duration: 60, shot: '#ff5ad0',
    types: types,
    sprites: { drifter: SF.ALIENS.drifter, swooper: SF.ALIENS.swooper, junk: Object.assign({ spin: true }, SF.ALIENS.junk), satellite: SF.ALIENS.satellite },
    spawns: Game.script(
      wave(3.5, 'drifter', [0.5]),
      wave(7, 'drifter', [0.3, 0.7], 1.6),
      wave(11.5, 'junk', [0.25]),
      wave(14.5, 'drifter', [0.6, 0.4], 1.2),
      wave(18.5, 'satellite', [0.45]),
      wave(22, 'drifter', [0.25, 0.5, 0.75], 0.9),
      wave(26.5, 'junk', [0.7, 0.3], 1.2),
      wave(30.5, 'swooper', [0.3]),
      wave(33, 'drifter', [0.7, 0.3], 1),
      wave(37, 'satellite', [0.7]),
      wave(38.5, 'junk', [0.3]),
      wave(40, 'heart', [0.5]),
      wave(41.5, 'swooper', [0.25, 0.75], 1.5),
      wave(45.5, 'drifter', [0.25, 0.5, 0.75], 0.7),
      wave(50, 'junk', [0.5]),
      wave(51.5, 'swooper', [0.6, 0.35], 1.2),
      wave(54.5, 'drifter', [0.35, 0.65], 0.8)
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
