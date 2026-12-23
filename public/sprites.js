// Space Flying — pixel-art sprite data and generators.
// Pure functions with no DOM access, so they run under node for tests.
(function (root) {
  'use strict';

  // ---- deterministic noise -------------------------------------------------
  function hash(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Smooth value noise in 0..1.
  function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s);
    const c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer(x, y) { return BAYER[((y & 3) << 2) | (x & 3)] / 16; }

  // ---- planets -------------------------------------------------------------
  // r is the radius in scene pixels at the reference 270-pixel-high scene.
  // surface(lat, dx, dy, r) returns the unlit [r,g,b]; lat runs -1 (north) to 1.
  function bands(colors, wobble) {
    return function (lat, dx, dy, r, seed) {
      const w = Math.sin(dx * 0.45 + seed) * 0.05 + (noise(dx / 5, dy / 2, seed) - 0.5) * wobble;
      const t = Math.min(0.999, Math.max(0, (lat + w + 1) / 2));
      return colors[Math.floor(t * colors.length)];
    };
  }

  const jupiterBands = bands([
    [176, 124, 86], [226, 196, 150], [158, 98, 66], [236, 212, 170], [196, 140, 92],
    [240, 220, 184], [150, 92, 62], [222, 188, 140], [170, 118, 84],
  ], 0.16);

  const PLANETS = [
    { name: 'MERCURY', r: 5, seed: 11, surface: function (lat, dx, dy, r, seed) {
      const n = noise(dx / 1.8, dy / 1.8, seed);
      return n > 0.66 ? [104, 100, 104] : n < 0.3 ? [182, 176, 168] : [146, 141, 138];
    } },
    { name: 'VENUS', r: 9, seed: 23, surface: bands(
      [[236, 206, 128], [212, 164, 84], [246, 226, 168], [224, 180, 100], [240, 214, 146]], 0.5) },
    { name: 'EARTH', r: 10, seed: 37, surface: function (lat, dx, dy, r, seed) {
      if (Math.abs(lat) > 0.84) return [238, 244, 252];
      if (noise(dx / 2.6 + 40, dy / 1.4 + 40, seed) > 0.74) return [226, 236, 250];
      const n = noise(dx / 3.4 + 9, dy / 3.4, seed);
      if (n > 0.7) return [196, 178, 104];
      if (n > 0.54) return [64, 168, 84];
      return n < 0.3 ? [28, 70, 176] : [38, 104, 214];
    } },
    { name: 'MARS', r: 7, seed: 41, surface: function (lat, dx, dy, r, seed) {
      if (lat < -0.78) return [242, 234, 228];
      const n = noise(dx / 2.4, dy / 2.4, seed);
      return n > 0.62 ? [148, 62, 44] : n < 0.28 ? [228, 134, 88] : [202, 94, 58];
    } },
    { name: 'JUPITER', r: 28, seed: 53, surface: function (lat, dx, dy, r, seed) {
      const sx = (dx - r * 0.3) / (r * 0.27), sy = (dy - r * 0.34) / (r * 0.15);
      const d = sx * sx + sy * sy;
      if (d < 0.55) return [206, 84, 58];
      if (d < 1) return [228, 128, 86];
      return jupiterBands(lat, dx, dy, r, seed);
    } },
    { name: 'SATURN', r: 20, seed: 67, rings: true, surface: bands(
      [[198, 170, 112], [230, 208, 150], [210, 184, 124], [244, 228, 178], [218, 192, 132], [190, 160, 104]], 0.1) },
    { name: 'URANUS', r: 14, seed: 71, surface: bands(
      [[150, 226, 226], [132, 212, 218], [164, 236, 232], [140, 218, 222]], 0.08) },
    { name: 'NEPTUNE', r: 13, seed: 83, surface: function (lat, dx, dy, r, seed) {
      if (lat > -0.45 && lat < -0.2 && noise(dx / 3, dy, seed) > 0.62) return [214, 228, 255];
      if (lat > 0.25 && lat < 0.5) return [44, 66, 188];
      return noise(dx / 4, dy / 2, seed) > 0.6 ? [70, 104, 232] : [58, 88, 218];
    } },
  ];

  const MOON = { name: 'MOON', r: 4, seed: 97, surface: function (lat, dx, dy, r, seed) {
    const n = noise(dx / 1.1, dy / 1.1, seed);
    return n > 0.68 ? [118, 120, 134] : n < 0.26 ? [216, 216, 224] : [174, 176, 190];
  } };

  // Light comes from the sun, off to the left and slightly above.
  const LIGHT = (function () {
    const v = [-0.74, -0.36, 0.57], m = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / m, v[1] / m, v[2] / m];
  })();
  const LEVELS = [0.3, 0.55, 0.8, 1];
  const RING_TILT = -0.35, RING_FLAT = 0.28, RING_IN = 1.28, RING_OUT = 2.05;

  function lit(base, lum, x, y) {
    const q = Math.max(0, Math.min(3, Math.floor(lum * 4.4 + 0.35 + bayer(x, y) - 0.5)));
    const f = LEVELS[q], k = 1 - f;
    return [Math.round(base[0] * f + 10 * k), Math.round(base[1] * f + 6 * k), Math.round(base[2] * f + 26 * k)];
  }

  // Returns { w, h, cx, cy, px } where px is row-major, each cell null or [r,g,b].
  function planetSprite(p) {
    const r = p.r;
    const hw = p.rings ? Math.ceil(r * RING_OUT) + 1 : r;
    const hh = p.rings ? Math.ceil(r * RING_OUT * (Math.sin(-RING_TILT) + RING_FLAT)) + 1 : r;
    const w = 2 * hw + 1, h = 2 * hh + 1;
    const px = new Array(w * h).fill(null);
    const cos = Math.cos(RING_TILT), sin = Math.sin(RING_TILT);
    const R = r + 0.5, d = p.detail || 1, lx = p.flip ? -LIGHT[0] : LIGHT[0];   // flip: lit from the right

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - hw, dy = y - hh;
        const inDisc = dx * dx + dy * dy <= r * r + r;
        let ring = null, front = false;
        if (p.rings) {
          const xr = dx * cos + dy * sin, yr = (-dx * sin + dy * cos) / RING_FLAT;
          const e = Math.hypot(xr, yr) / r;
          if (e >= RING_IN && e <= RING_OUT && !(e > 1.66 && e < 1.74)) {
            const base = e < 1.5 ? [176, 156, 118] : e < 1.66 ? [226, 208, 164] : [196, 176, 134];
            // the planet casts a shadow across the far side of the rings
            const shadowed = xr > 0 && Math.abs(yr * RING_FLAT) < r * 0.9 && yr < 0;
            ring = lit(base, shadowed ? 0.12 : 0.62, x, y);
            front = yr > 0;
          }
        }
        if (inDisc && !(ring && front)) {
          const nx = dx / R, ny = dy / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const lum = Math.max(0, nx * lx + ny * LIGHT[1] + nz * LIGHT[2]);
          px[y * w + x] = lit(p.surface(dy / R, dx / d, dy / d, r / d, p.seed), lum, x, y);
        } else if (ring) {
          px[y * w + x] = ring;
        }
      }
    }
    return { w: w, h: h, cx: hw, cy: hh, px: px };
  }

  // ---- sprite helpers ---------------------------------------------------------
  // Sprites are character grids: '.' is empty, any other character is a palette key.
  // Symmetric ones are authored as one half and mirrored.
  function mirrorX(rows) {            // left half -> full width
    return rows.map(function (r) { return r + r.split('').reverse().join(''); });
  }
  function mirrorY(rows) {            // top half -> full height
    return rows.concat(rows.slice().reverse());
  }
  // Swap palette keys from column `from` rightwards: the side facing away from the light.
  function shade(rows, from, map) {
    return rows.map(function (r) {
      return r.slice(0, from) + r.slice(from).replace(/./g, function (ch) { return map[ch] || ch; });
    });
  }
  // A copy of the sprite with a one-pixel dark edge (key K) around it, so it reads
  // against bright backdrops. The grid grows by one cell on every side.
  function outline(def) {
    const h = def.rows.length, w = def.rows[0].length;
    const at = function (x, y) { return y >= 0 && y < h && x >= 0 && x < w && def.rows[y][x] !== '.'; };
    const rows = [];
    for (let y = -1; y <= h; y++) {
      let row = '';
      for (let x = -1; x <= w; x++) {
        if (at(x, y)) { row += def.rows[y][x]; continue; }
        let edge = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy)) edge = true;
        row += edge ? 'K' : '.';
      }
      rows.push(row);
    }
    return Object.assign({}, def, { rows: rows, palette: Object.assign({ K: '#0b0820' }, def.palette) });
  }

  // ---- rocket (nose up, lit from the left) ------------------------------------
  const ROCKET = {
    palette: {
      R: '#e8405a', D: '#9a1f3f', H: '#ff8094', W: '#f6f6fb', L: '#b8bfd6', G: '#6a7090', g: '#40445e',
      B: '#1b2a6e', b: '#0f1846', C: '#74dcff', Y: '#ffd95a', O: '#d49a2a', S: '#8a90a8',
    },
    rows: shade(mirrorX([
      '..........H',
      '..........R',
      '.........HR',
      '.........RR',
      '........HRR',
      '........RRR',
      '.......HRRR',
      '.......RRRR',
      '......HRRRR',
      '......RRRRR',
      '.....SSSSSS',
      '.....WWWWWW',
      '.....WWWWWW',
      '.....WWWSSS',
      '.....WWSBBB',
      '.....WWSBCC',
      '.....WWSBCB',
      '.....WWSBBB',
      '.....WWSBBB',
      '.....WWWSSS',
      '.....WWWWWW',
      '.....WWWWWW',
      '.....YYYYYY',
      '.....YYYYYY',
      '.....WWWWWW',
      '.....WWWWWW',
      '.....WWWWWW',
      '.....WWWWWW',
      '.....WWWWWW',
      '....HWWWWWW',
      '...HRWWWWWW',
      '..HRRWWWWWW',
      '.HRRRWWWWWW',
      '.RRRRWWWWWW',
      'HRRRRWWWWWW',
      'RRRRRWWWWWW',
      'RRRRRSSSSSS',
      'RRRRRGGGGGG',
      'RRRR.GGGGGG',
      'RRR...GGGGG',
      'RR....GGGGG',
      'R......GGGG',
      '.......GGGG',
      '........ggg',
    ]), 13, { W: 'L', R: 'D', H: 'D', Y: 'O', C: 'B', B: 'b', G: 'g', S: 'G' }),
  };

  // ---- aliens and hazards (facing left; one cell is one scene pixel) ----------
  // `alt` is an optional second animation frame.
  const DRIFTER_TOP = [
    '......HHG',
    '....HHGGG',
    '...HGGGGG',
    '..HGGGGGG',
    '.HGGEEEGG',
    '.GGEEPPEG',
    '.GGEEPPEG',
    'GGGGEEEGG',
    'GGGGGGGGG',
    'GGGGGMMMM',
    'gGGGGGGGG',
  ];
  const ALIENS = {
    drifter: {
      palette: { G: '#5ee66a', g: '#2a9a48', H: '#b6ffb0', E: '#f6f6fb', P: '#1b1230', M: '#17603a' },
      rows: shade(mirrorX(DRIFTER_TOP.concat(['.gGGgGGgg', '.gG.gG.gG', 'g...g..g.'])), 13, { G: 'g', H: 'G' }),
      alt: shade(mirrorX(DRIFTER_TOP.concat(['.gGGgGGgg', '..gG.gG.g', '..g..g..g'])), 13, { G: 'g', H: 'G' }),
    },
    swooper: {
      palette: { M: '#d85ae8', m: '#7a2a9a', H: '#ffb0ff', E: '#f6f6fb', P: '#1b1230', Y: '#fff6c8', O: '#ff9a2e' },
      rows: mirrorY([
        '...........mmmMMm.',
        '........mMMMMMMm..',
        '.....HMMMMMMMMMmO.',
        '..HHMMMEEMMMMMmmOY',
        'HHMMMMEPPEMMMmmmOY',
      ]),
      alt: mirrorY([
        '...........mmmMMm.',
        '........mMMMMMMm..',
        '.....HMMMMMMMMMm..',
        '..HHMMMEEMMMMMmmO.',
        'HHMMMMEPPEMMMmmmOO',
      ]),
    },
    shooter: {
      palette: { C: '#74dcff', c: '#2f8fc4', W: '#e8fbff', S: '#c8cee2', s: '#8a90a8', D: '#4a4e68',
        R: '#e8405a', Y: '#ffd95a', A: '#5ee66a', P: '#1b1230' },
      rows: shade(mirrorX([
        '........cCC',
        '......cCCCC',
        '.....cCWCCC',
        '....cCWCAAA',
        '....cCCAPAA',
        '....cCCAAAA',
        '..SSSSSSSSS',
        '.SSSSSSSSSS',
        'SSRSSSYSSSR',
        'SSSSSSSSSSS',
        'sssssssssss',
        '.ssssssssss',
        '...DDsssDDD',
        '....D...DDD',
        '...DD....DD',
        '...D......Y',
      ]), 16, { S: 's', s: 'D', C: 'c', W: 'C' }),
      alt: shade(mirrorX([
        '........cCC',
        '......cCCCC',
        '.....cCWCCC',
        '....cCWCAAA',
        '....cCCAPAA',
        '....cCCAAAA',
        '..SSSSSSSSS',
        '.SSSSSSSSSS',
        'SSYSSSRSSSY',
        'SSSSSSSSSSS',
        'sssssssssss',
        '.ssssssssss',
        '...DDsssDDD',
        '....D...DDD',
        '...DD....DD',
        '...D......R',
      ]), 16, { S: 's', s: 'D', C: 'c', W: 'C' }),
    },
    junk: {
      palette: { S: '#b8bfd6', s: '#6a7090', W: '#f2f2f6', O: '#c9783a' },
      rows: [
        '....SSs.....',
        '...SSSSs....',
        '..SWSSSss...',
        '.SSSSOSSs...',
        'SSWSSSSSSs..',
        'sSSSSSSOSSs.',
        '.sSSSsSSSSSs',
        '..sSSSSSWSSs',
        '...sSOSSSSs.',
        '....sSSSss..',
        '.....sSss...',
        '......ss....',
      ],
    },
    satellite: {
      palette: { B: '#3a6ae0', b: '#1b2a6e', L: '#8ab4ff', S: '#c8cee2', s: '#6a7090', W: '#f6f6fb', Y: '#ffd95a' },
      rows: mirrorX([
        '..........sSS',
        'LBBbLBBb..SSS',
        'BBBbBBBb..SWS',
        'BBBbBBBb..SSS',
        'bbbbbbbbssSYY',
        'LBBbLBBbssSYY',
        'BBBbBBBb..SSS',
        'BBBbBBBb..SSS',
        'bbbbbbbb..sSS',
        '..........sss',
      ]),
    },
  };
  const HEART = {
    palette: { R: '#e8405a', W: '#ffc2cc' },
    rows: ['.RR.RR.', 'RWRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
  };

  // ---- 5x7 pixel font ------------------------------------------------------
  const FONT = {
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    4: ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
    5: ['#####', '#....', '#....', '####.', '....#', '....#', '####.'],
    6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.####'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
    J: ['..###', '....#', '....#', '....#', '....#', '#...#', '.###.'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  };

  // Width in font pixels: 5 per glyph plus 1 between glyphs.
  function textWidth(str) { return str.length * 6 - 1; }

  // Every string the home screen draws.
  const TEXT = {
    title: 'SPACE FLYING',
    tagline: 'BLAST OFF. VISIT EVERY PLANET. FLY HOME.',
    start: 'START GAME',
    controls: 'ARROW KEYS MOVE - SPACE BAR SHOOTS',
    touchControls: 'ON-SCREEN PAD MOVES - FIRE SHOOTS',
    music: 'PRESS ANY KEY FOR MUSIC - M MUTES', touchMusic: 'TAP FOR MUSIC',
    top: 'TOP SCORES',
  };

  const api = { TEXT: TEXT, outline: outline, MOON: MOON, ALIENS: ALIENS, HEART: HEART, PLANETS: PLANETS, planetSprite: planetSprite, ROCKET: ROCKET, FONT: FONT,
    textWidth: textWidth, noise: noise, hash: hash, bayer: bayer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SF = api;
})(typeof window !== 'undefined' ? window : globalThis);
