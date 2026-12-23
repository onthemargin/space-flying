// Space Flying — small canvas helpers shared by the home screen and the game.
(function () {
  'use strict';
  const SF = window.SF;

  function rng(seed) {                    // mulberry32
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // A planetSprite() result -> canvas.
  function spriteCanvas(s) {
    const c = makeCanvas(s.w, s.h), g = c.getContext('2d');
    const img = g.createImageData(s.w, s.h);
    for (let i = 0; i < s.px.length; i++) {
      const p = s.px[i];
      if (!p) continue;
      img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // A { rows, palette } character grid -> canvas, each cell scale x scale pixels.
  function gridCanvas(def, scale) {
    const u = scale || 1, c = makeCanvas(def.rows[0].length * u, def.rows.length * u), g = c.getContext('2d');
    def.rows.forEach(function (row, y) {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        g.fillStyle = def.palette[row[x]];
        g.fillRect(x * u, y * u, u, u);
      }
    });
    return c;
  }

  // Quarter turn clockwise: what pointed up now points right.
  function rotateRight(src) {
    const c = makeCanvas(src.height, src.width), g = c.getContext('2d');
    g.translate(c.width, 0);
    g.rotate(Math.PI / 2);
    g.drawImage(src, 0, 0);
    return c;
  }

  // color is a string, or a function of the glyph row (0..6) for gradients.
  function drawText(g, str, x, y, scale, color) {
    for (let i = 0; i < str.length; i++) {
      const glyph = SF.FONT[str[i]];
      if (!glyph) continue;
      for (let r = 0; r < 7; r++) {
        g.fillStyle = typeof color === 'function' ? color(r) : color;
        for (let c = 0; c < 5; c++) {
          if (glyph[r][c] === '#') g.fillRect(x + (i * 6 + c) * scale, y + r * scale, scale, scale);
        }
      }
    }
  }

  // Deep space with a dithered violet/blue nebula, as an ImageData-backed canvas.
  // paint(x, y, rgb) may overwrite rgb in place to add something on top.
  function spaceCanvas(w, h, paint) {
    const c = makeCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const rgb = [0, 0, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = SF.noise(x / 70, y / 55, 5) * 0.6 + SF.noise(x / 24, y / 22, 6) * 0.3 + SF.noise(x / 9, y / 9, 7) * 0.1;
        const m = SF.noise(x / 90 + 30, y / 70, 8);
        const lvl = Math.max(0, Math.min(3, Math.floor((n - 0.42) * 9 + SF.bayer(x, y))));
        rgb[0] = 7 + lvl * (m > 0.5 ? 9 : 3); rgb[1] = 6 + lvl * 3; rgb[2] = 16 + lvl * (m > 0.5 ? 13 : 17);
        if (paint) paint(x, y, rgb);
        const i = (y * w + x) * 4;
        d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Size the canvas bitmap to what is actually visible. The canvas is pinned to the
  // viewport with CSS, so its box (unlike 100vh on iPad Safari) excludes the toolbars.
  function fit(canvas) {
    const box = canvas.getBoundingClientRect();
    const size = window.SFFit.sceneSize(Math.max(1, box.width), Math.max(1, box.height));
    canvas.width = size.w; canvas.height = size.h;
    return { W: size.w, H: size.h, cssW: box.width, cssH: box.height };
  }

  // The top-score table, centred, one row per entry: rank, initials, score, level reached.
  function drawScores(g, w, y, list, scale, mark, flash) {
    list.forEach(function (e, i) {
      const row = (i + 1) + ' ' + e.name + ' ' + String(e.score).padStart(6, '0') + ' LV' + e.level;
      const x = Math.round((w - SF.textWidth(row) * scale) / 2), ry = y + i * 9 * scale;
      const color = i === mark ? (flash ? '#ffd95a' : '#f2ffff') : i === 0 ? '#6adcff' : '#cfd6ff';
      drawText(g, row, x + scale, ry + scale, scale, '#0b0820');
      drawText(g, row, x, ry, scale, color);
    });
  }

  window.SFG = { fit: fit, drawScores: drawScores, rng: rng, makeCanvas: makeCanvas, spriteCanvas: spriteCanvas, gridCanvas: gridCanvas,
    rotateRight: rotateRight, drawText: drawText, spaceCanvas: spaceCanvas };
})();
