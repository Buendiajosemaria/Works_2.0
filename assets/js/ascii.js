// ASCII motion cards for the AI evaluation work. Two character grids on one canvas:
// - ui:  56 × 24 readable cells (frame, labels, numbers, highlights), DM Mono at the card size;
// - art: a finer grid behind it, 2× across and 3× down with glyphs about half the size, so the
//        generative scenes have enough resolution to read as pictures.
// No dependencies. Exposes window.AsciiCards.mount(canvas) -> { fit, show, hide, cols }.
(() => {
  const SCRIPT = document.currentScript && document.currentScript.src;   // assets resolve next to this file
  const COLS = 56, ROWS = 24, KX = 2, KY = 3, FC = COLS * KX, FR = ROWS * KY;
  const CELL = 0.68;   // art cell width / height
  const INK = { frame: '#3a3a3a', dim: '#8c8c8c', fg: '#ededed', soft: '#cfcfcf' };
  const RAMP = ' .,:;-=+*xo#%@';
  // Okabe–Ito sky blue, the CV's colour for AI work, stepped from dark to white.
  const BLUE = ['#1d3746', '#265d7c', '#3687b6', '#56b4e9', '#a3daf7', '#ffffff'];
  const MARBLE = ['#3a3a3a', '#5c5c5c', '#828282', '#ababab', '#d6d6d6', '#ffffff'];   // the bust
  const NBSP = ' ';

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - Math.pow(1 - clamp(t), 3);
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hash = (x, y, s = 0) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const seg = (px, py, ax, ay, bx, by) => {
    const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay;
    const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay));
    return Math.hypot(pax - bax * h, pay - bay * h);
  };

  /* ---------- Grids ---------- */
  class Grid {
    constructor(cols, rows) {
      this.cols = cols; this.rows = rows;
      const n = cols * rows;
      this.ch = new Array(n); this.col = new Array(n); this.val = new Float32Array(n); this.bg = new Uint8Array(n);
      this.frames = [];
      this.clear();
    }
    clear() { this.ch.fill(' '); this.col.fill(INK.dim); this.val.fill(0); this.bg.fill(0); this.frames.length = 0; }
    put(x, y, c, color, bg = 0) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
      const i = y * this.cols + x; this.ch[i] = c; this.col[i] = color; this.bg[i] = bg;
    }
    text(x, y, s, color) { [...s].forEach((c, i) => { if (c !== ' ') this.put(x + i, y, c, color); }); }
    // Labels set into a line or over art: spaces clear what is underneath.
    tag(x, y, s, color) { [...s].forEach((c, i) => this.put(x + i, y, c === ' ' ? NBSP : c, color, 1)); }
    // Density shading: brighter wins where shapes overlap, unless forced (z-buffered scenes).
    shade(x, y, v, force = false, pal = BLUE) {
      x = Math.round(x); y = Math.round(y); v = clamp(v);
      if (v < 0.05 || x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
      const i = y * this.cols + x; if (!force && this.val[i] >= v) return;
      this.val[i] = v;
      this.ch[i] = RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(v * (RAMP.length - 1)))];
      this.col[i] = pal[Math.min(pal.length - 1, Math.floor(v * pal.length))];
    }
    hline(x0, x1, y, color, c = '─') { for (let x = x0; x <= x1; x++) this.put(x, y, c, color); }
    box(x, y, w, h, color) {
      this.hline(x + 1, x + w - 2, y, color); this.hline(x + 1, x + w - 2, y + h - 1, color);
      for (let j = y + 1; j < y + h - 1; j++) { this.put(x, j, '│', color); this.put(x + w - 1, j, '│', color); }
      this.put(x, y, '┌', color); this.put(x + w - 1, y, '┐', color); this.put(x, y + h - 1, '└', color); this.put(x + w - 1, y + h - 1, '┘', color);
    }
    rule(y, color) { this.hline(1, this.cols - 2, y, color); this.put(0, y, '├', color); this.put(this.cols - 1, y, '┤', color); }
  }

  // Run a shader-like function over a rectangle of art cells. fn(u, v, aspect, cellV, i, j) -> value.
  // ss > 1 averages ss × ss samples per cell, which anti-aliases edges into the in-between glyphs.
  function field(g, r, fn, gain = 1, ss = 1) {
    const a = r.w * CELL / r.h, cv = 1 / r.h, inv = 1 / (ss * ss);
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
      let v = 0;
      if (ss === 1) v = fn((i + 0.5) / r.w, (j + 0.5) / r.h, a, cv, i, j);
      else for (let sj = 0; sj < ss; sj++) for (let si = 0; si < ss; si++) v += Math.max(0, fn((i + (si + 0.5) / ss) / r.w, (j + (sj + 0.5) / ss) / r.h, a, cv / ss, i, j)) * inv;
      if (v > 0) g.shade(r.x + i, r.y + j, v * gain);
    }
  }

  /* ---------- Meshes: the David head, rasterised in software into art cells ---------- */
  // Scan of SMK's plaster cast of the head of Michelangelo's David (SMK – Statens Museum for Kunst /
  // Scan the World, CC0), optimised by Thomas Flynn (CC BY 4.0). Packed by scripts/david.mjs.
  let DAVID = null, davidLoad = null;
  function loadDavid() {
    if (davidLoad) return davidLoad;
    const url = (window.ASCII_ASSETS && window.ASCII_ASSETS.david) || (SCRIPT ? new URL('../models/david-head.bin', SCRIPT).href : 'assets/models/david-head.bin');
    const inline = window.ASCII_ASSETS && window.ASCII_ASSETS.davidB64;   // for hosts that cannot serve the .bin
    const bytes = inline
      ? Promise.resolve(Uint8Array.from(atob(inline), c => c.charCodeAt(0)).buffer)
      : fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    davidLoad = bytes.then(buf => {
      const dv = new DataView(buf), n = dv.getUint32(4, true), t = dv.getUint32(8, true), sc = dv.getFloat32(12, true);
      const q = new Int16Array(buf, 16, n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3);
      for (let k = 0; k < n * 3; k++) P[k] = q[k] / 32767 * sc;
      const I = new Uint16Array(buf, 16 + n * 6, t * 3);
      for (let k = 0; k < t * 3; k += 3) {                      // area-weighted vertex normals
        const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
        const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const o of [a, b, c]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
      }
      for (let k = 0; k < n * 3; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
      DAVID = { P, N, I, n, t };
    }).catch(() => { DAVID = null; });
    return davidLoad;
  }
  const KEY = (() => { const v = [-0.5, 0.55, 0.67], l = Math.hypot(...v); return v.map(x => x / l); })();
  const RIM = (() => { const v = [0.85, 0.3, -0.42], l = Math.hypot(...v); return v.map(x => x / l); })();
  // Draws mesh m into rect r of grid g. o: yaw, pitch (radians), size (mesh height as a fraction of
  // the rect height), cx, cy (centre, fractions of the rect), key (key light strength), gain, ss.
  function renderMesh(g, r, m, o) {
    const S = o.ss || 2, W = r.w * S, H = r.h * S;
    const depth = new Float32Array(W * H).fill(-1e9), lum = new Float32Array(W * H);
    const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0);
    const rows = r.h * o.size * S, cols = rows / CELL, ox = W * (o.cx ?? 0.5), oy = H * (o.cy ?? 0.5);
    const n = m.n, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), NX = new Float32Array(n), NY = new Float32Array(n), NZ = new Float32Array(n);
    const rot = (x, y, z) => { const x1 = x * cy + z * sy, z1 = -x * sy + z * cy; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; };
    for (let i = 0; i < n; i++) {
      const [x, y, z] = rot(m.P[3 * i], m.P[3 * i + 1], m.P[3 * i + 2]);
      X[i] = ox + x * cols; Y[i] = oy - y * rows; Z[i] = z;
      const [a, b, c] = rot(m.N[3 * i], m.N[3 * i + 1], m.N[3 * i + 2]); NX[i] = a; NY[i] = b; NZ[i] = c;
    }
    const key = o.key ?? 1, KD = o.keyDir || KEY;
    for (let k = 0; k < m.t * 3; k += 3) {
      const a = m.I[k], b = m.I[k + 1], c = m.I[k + 2];
      const area = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(X[a], X[b], X[c]))), x1 = Math.min(W - 1, Math.ceil(Math.max(X[a], X[b], X[c])));
      const y0 = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[c]))), y1 = Math.min(H - 1, Math.ceil(Math.max(Y[a], Y[b], Y[c])));
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const fx = px + 0.5, fy = py + 0.5;
        const w0 = ((X[b] - fx) * (Y[c] - fy) - (Y[b] - fy) * (X[c] - fx)) / area;
        const w1 = ((X[c] - fx) * (Y[a] - fy) - (Y[c] - fy) * (X[a] - fx)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * Z[a] + w1 * Z[b] + w2 * Z[c], idx = py * W + px;
        if (z <= depth[idx]) continue;
        depth[idx] = z;
        let nx = w0 * NX[a] + w1 * NX[b] + w2 * NX[c], ny = w0 * NY[a] + w1 * NY[b] + w2 * NY[c], nz = w0 * NZ[a] + w1 * NZ[b] + w2 * NZ[c];
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const d = nx * KD[0] + ny * KD[1] + nz * KD[2], rim = nx * RIM[0] + ny * RIM[1] + nz * RIM[2];
        lum[idx] = 0.06 + 0.92 * Math.max(0, d) * key + 0.5 * Math.pow(Math.max(0, rim), 3) * (0.4 + 0.6 * key);
      }
    }
    // down-sample to cells; coverage blends the edge over whatever is already in the cell
    const gain = o.gain ?? 1, cells = [];
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
      let cov = 0, sum = 0;
      for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) { const q = (j * S + sj) * W + i * S + si; if (depth[q] > -1e8) { cov++; sum += lum[q]; } }
      if (cov) cells.push([i, j, sum / cov, cov / (S * S)]);
    }
    // Smooth: a light 3 × 3 blur over the bust's cells takes out speckle from facets and curls.
    if (o.smooth && cells.length) {
      const map = new Map(cells.map((c, k) => [c[1] * r.w + c[0], k])), src = cells.map(c => c[2]);
      cells.forEach((c, k) => {
        let sum = src[k] * 4, wsum = 4;
        for (const [di, dj, w] of [[1, 0, 2], [-1, 0, 2], [0, 1, 1], [0, -1, 1], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) {
          const q = map.get((c[1] + dj) * r.w + c[0] + di); if (q !== undefined) { sum += src[q] * w * o.smooth; wsum += w * o.smooth; }
        }
        c[2] = sum / wsum;
      });
    }
    // Equalise: glyph density squeezes mid-tones, so spread the bust's own tones evenly across the
    // ramp by rank (standard ASCII-art practice). lift keeps the darkest planes from vanishing.
    if (o.equalize && cells.length > 8) {
      const order = cells.map((c, k) => k).sort((a, b) => cells[a][2] - cells[b][2]), lift = o.equalize[0], top = o.equalize[1], dim = o.key ?? 1;
      order.forEach((k, rank) => { cells[k][2] = (lift + (top - lift) * Math.pow(rank / (order.length - 1), o.equalize[2] || 1)) * (0.25 + 0.75 * dim); });
    }
    for (const [i, j, lv, f] of cells) {
      let v = lv;
      if (o.contrast) v = Math.pow(clamp((v - o.contrast[0]) / (o.contrast[1] - o.contrast[0])), o.contrast[2] || 1);
      const gi = (r.y + j) * g.cols + r.x + i;
      g.shade(r.x + i, r.y + j, v * gain * f + g.val[gi] * (1 - f), true, o.palette);
    }
  }

  /* ---------- Big pixel font: 5 px tall, drawn with half blocks in 3 ui rows ---------- */
  const GLYPHS = {
    0: [' ### ', '#   #', '#   #', '#   #', ' ### '], 1: ['  #  ', ' ##  ', '  #  ', '  #  ', ' ### '],
    2: [' ### ', '#   #', '  ## ', ' #   ', '#####'], 3: ['#### ', '    #', ' ### ', '    #', '#### '],
    4: ['#  # ', '#  # ', '#####', '   # ', '   # '], 5: ['#####', '#    ', '#### ', '    #', '#### '],
    6: [' ### ', '#    ', '#### ', '#   #', ' ### '], 7: ['#####', '    #', '   # ', '  #  ', '  #  '],
    8: [' ### ', '#   #', ' ### ', '#   #', ' ### '], 9: [' ### ', '#   #', ' ####', '    #', ' ### '],
    ',': ['   ', '   ', '   ', ' # ', '#  '], '+': ['     ', '  #  ', ' ### ', '  #  ', '     '],
    R: ['#### ', '#   #', '#### ', '#  # ', '#   #'], L: ['#    ', '#    ', '#    ', '#    ', '#####'],
    H: ['#   #', '#   #', '#####', '#   #', '#   #'], F: ['#####', '#    ', '#### ', '#    ', '#    ']
  };
  function big(g, x, y, str, color) {
    let cx = x;
    for (const c of str) {
      const gl = GLYPHS[c]; if (!gl) { cx += 3; continue; }
      const w = gl[0].length;
      for (let r = 0; r < 3; r++) for (let k = 0; k < w; k++) {
        const top = gl[r * 2] && gl[r * 2][k] === '#', bot = gl[r * 2 + 1] && gl[r * 2 + 1][k] === '#';
        if (top || bot) g.put(cx + k, y + r, top && bot ? '█' : top ? '▀' : '▄', color);
      }
      cx += w + 1;
    }
  }

  /* =====================================================================================
     SpaceX Super Intelligence: the four modalities, one tile each (art cells 50 × 17)
     ===================================================================================== */
  const TILES = { image: { x: 4, y: 4, w: 50, h: 17 }, video: { x: 58, y: 4, w: 50, h: 17 }, audio: { x: 4, y: 22, w: 50, h: 17 }, mesh: { x: 58, y: 22, w: 50, h: 17 } };

  // A generated landscape resolving out of noise, step by step, then holding: a bright evening
  // sky behind dark mountain ranges, the sun going down between them, a lake reflecting it all.
  function landscape(u, v, a, t) {
    const hz = 0.66;
    const sky = y => 0.1 + 0.78 * Math.pow(clamp(y / hz), 1.3);
    if (v < hz) {
      const d = Math.hypot((u - 0.62) * a, v - 0.5);
      let val = Math.max(sky(v), ss(0.2, 0.17, d), 0.9 * Math.exp(-d * d * 9));
      const far = 0.5 + 0.05 * Math.sin(u * 6 + 1.2) + 0.03 * Math.sin(u * 17 + 0.4);
      if (v > far) val = v < far + 0.035 ? 0.5 : 0.28;                          // far range, lit ridge
      const near = 0.57 + 0.06 * Math.sin(u * 3.7 + 2.6) + 0.025 * Math.sin(u * 23);
      if (v > near) val = 0.06;                                                  // near range, silhouette
      return val;
    }
    const depth = (v - hz) / (1 - hz), mirror = hz - (v - hz) * 1.2;
    const ripple = 0.5 + 0.5 * Math.sin(v * 150 - t * 5 + Math.sin(u * 30) * 2);
    const streak = Math.exp(-Math.pow((u - 0.62) * a * (1.8 + depth * 1.6), 2));
    return Math.max(sky(mirror) * 0.7 * (0.5 + 0.5 * ripple), streak * (1 - depth * 0.3) * (0.45 + 0.55 * ripple));
  }
  function imageTile(g, ui, t) {
    const r = TILES.image, p = (t % 5) / 5;
    const noise = Math.round((1 - ease((p - 0.04) / 0.55)) * 24) / 24, seed = Math.floor(t * 12);
    field(g, r, (u, v, a, cv, i, j) => landscape(u, v, a, t) * (1 - noise) + hash(i, j, seed) * noise * 0.9);
    ui.tag(26 - 11, 2, ` STEP ${String(Math.round((1 - noise) * 24)).padStart(2, '0')}/24 `, INK.dim);
  }

  // Film running through the gate; the ball bounces from frame to frame.
  function videoTile(g, ui, t) {
    const r = TILES.video, pitch = 17, off = t * 9, gate = r.w / 2;
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
      const gx = i + off, k = Math.floor(gx / pitch), fx = gx - k * pitch;
      let val = 0;
      if (j === 0 || j === r.h - 1) val = Math.floor(gx) % 4 < 2 ? 0.4 : 0.1;          // sprocket holes
      else if (fx >= 1.4) {
        const u = (fx - 1.4) / (pitch - 1.4), v = (j - 0.5) / (r.h - 2), aa = (pitch - 1.4) * CELL / (r.h - 2);
        const hgt = Math.abs(Math.sin(((k * 0.19) % 1) * Math.PI));
        const squash = hgt < 0.15 ? 1.25 : 1;
        const d = Math.hypot((u - 0.5) * aa / squash, (v - (0.8 - hgt * 0.56)) * squash);
        val = Math.max(v > 0.86 ? 0.34 : 0.17, ss(0.17, 0.12, d) * (0.75 + 0.25 * (1 - v)));
        const inGate = Math.abs(k * pitch + pitch / 2 - off - gate) < pitch / 2;
        val *= inGate ? 1 : 0.55;
      }
      if (val > 0) g.shade(r.x + i, r.y + j, val);
    }
    ui.put(41, 1, '▼', INK.fg, 1);
    ui.tag(53 - 9, 2, ' 24 FPS ', INK.dim);
  }

  // A waveform scrolling past a playhead; what has played is brighter.
  function audioTile(g, ui, t) {
    const r = TILES.audio, head = Math.floor(r.w * 0.36);
    for (let i = 0; i < r.w; i++) {
      const s = i + t * 16;
      const env = 0.18 + 0.82 * Math.pow(Math.abs(Math.sin(s * 0.045)), 1.2) * (0.65 + 0.35 * Math.sin(s * 0.19 + 1.3));
      const amp = env * (0.5 + 0.5 * Math.abs(Math.sin(s * 0.83) * Math.cos(s * 0.37)));
      const played = i <= head;
      for (let j = 0; j < r.h; j++) {
        const d = Math.abs((j + 0.5) / r.h - 0.5) * 2;
        let val = 0;
        if (d < amp) val = (played ? 0.48 : 0.26) + (played ? 0.5 : 0.22) * (1 - d / amp);
        else if (Math.abs(j - (r.h - 1) / 2) < 0.6) val = 0.12;
        if (i === head) val = Math.max(val, 0.95);
        if (val > 0) g.shade(r.x + i, r.y + j, val);
      }
    }
    ui.tag(26 - 9, 8, ' STEREO ', INK.dim);
  }

  // A shaded torus turning in space (after donut.c): the 3D and interactive evaluations.
  function meshTile(g, ui, t) {
    const r = TILES.mesh, z = new Float32Array(r.w * r.h);
    const A = t * 0.9, B = t * 0.45, cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
    const R1 = 1, R2 = 2, K2 = 5, K1y = r.h * 0.47 * K2 / (R1 + R2), K1x = K1y / CELL;
    for (let th = 0; th < 6.283; th += 0.08) {
      const ct = Math.cos(th), st = Math.sin(th);
      for (let ph = 0; ph < 6.283; ph += 0.025) {
        const cp = Math.cos(ph), sp = Math.sin(ph), cx = R2 + R1 * ct, cy = R1 * st;
        const x = cx * (cB * cp + sA * sB * sp) - cy * cA * sB;
        const y = cx * (sB * cp - sA * cB * sp) + cy * cA * cB;
        const ooz = 1 / (K2 + cA * cx * sp + cy * sA);
        const xp = Math.floor(r.w / 2 + K1x * ooz * x), yp = Math.floor(r.h / 2 - K1y * ooz * y);
        if (xp < 0 || yp < 0 || xp >= r.w || yp >= r.h) continue;
        const idx = yp * r.w + xp;
        if (ooz <= z[idx]) continue;
        z[idx] = ooz;
        const L = cp * ct * sB - cA * ct * sp - sA * st + cB * (cA * st - ct * sA * sp);
        g.shade(r.x + xp, r.y + yp, L > 0 ? 0.22 + 0.78 * clamp(L / 1.4) : 0.1, true);
      }
    }
    ui.tag(53 - 12, 8, ' REAL-TIME ', INK.dim);
  }

  function spacex(g, ui, t) {
    imageTile(g, ui, t); videoTile(g, ui, t); audioTile(g, ui, t); meshTile(g, ui, t);
    for (const r of Object.values(TILES)) g.frames.push([r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1]);
    ui.tag(3, 2, ' IMAGE ', INK.fg); ui.tag(30, 2, ' VIDEO ', INK.fg);
    ui.tag(3, 8, ' AUDIO ', INK.fg); ui.tag(30, 8, ' 3D ', INK.fg);
  }

  /* =====================================================================================
     Alignerr: annotating a sequence. Viewer, shot notes, filmstrip, timeline.
     ===================================================================================== */
  const VIEW = { x: 4, y: 3, w: 104, h: 29 };   // full card width, about 2.4 : 1
  const SHOTS = [
    { size: 'WIDE', camera: 'STATIC', depth: 'DEEP', framing: 'THIRDS LEFT', story: 'NARRATIVE · SUBJECT ENTERS THE GALLERY' },
    { size: 'FULL', camera: 'TRACKING', depth: 'MEDIUM', framing: 'LEAD ROOM', story: 'CUT → SHOT 2 · TRACKING · WALK CYCLE' },
    { size: 'CLOSE-UP', camera: 'ORBIT', depth: 'SHALLOW', framing: 'CENTRE', story: 'CUT → SHOT 3 · POV · DAVID · LIGHT REVEAL' }
  ];
  const LOOP = 9;
  const FRONT_KEY = (() => { const v = [-0.34, 0.42, 0.84], l = Math.hypot(...v); return v.map(x => x / l); })();   // near the camera: faces read in ASCII when the sockets go dark

  /* ----- Walk cycle: a jointed side-view figure driven by gait curves (height = 1) -----
     Per leg, phase 0 = heel strike: hip flexion peaks at contact and extends to toe-off; the knee
     takes a small loading bend after contact and a big swing bend; the foot lands toes up, rolls
     flat, then peels off heel first. The pelvis height keeps the lower foot on the floor, which gives
     the bob; arms swing against the legs; the far side sits darker behind. */
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const BODY = { thigh: 0.245, shin: 0.245, ankle: 0.045, torso: 0.29, upper: 0.18, fore: 0.15, hand: 0.075 };
  const CYCLE = 1.05;   // seconds per stride
  const gauss = (p, m, s) => { const d = (((p - m) % 1) + 1.5) % 1 - 0.5; return Math.exp(-d * d / (2 * s * s)); };
  const hipFlex = p => (10 + 21 * Math.cos(TAU * p) - 4 * Math.sin(TAU * p)) * D2R;
  function leg(p) {
    const th = hipFlex(p), kn = (6 + 14 * gauss(p, 0.12, 0.06) + 58 * gauss(p, 0.72, 0.1)) * D2R;
    const ft = (14 * gauss(p, 0, 0.05) - 38 * gauss(p, 0.6, 0.06) + 6 * gauss(p, 0.86, 0.08)) * D2R;
    const knee = [BODY.thigh * Math.sin(th), -BODY.thigh * Math.cos(th)], sa = th - kn;
    const ankle = [knee[0] + BODY.shin * Math.sin(sa), knee[1] - BODY.shin * Math.cos(sa)];
    const c = Math.cos(ft), s = Math.sin(ft), at = (x, y) => [ankle[0] + x * c - y * s, ankle[1] + x * s + y * c];
    const heel = at(-0.035, -BODY.ankle), toe = at(0.13, -BODY.ankle);
    return { knee, ankle, heel, toe, low: Math.min(heel[1], toe[1]), cx: heel[1] < toe[1] ? heel[0] : toe[0] };
  }
  // Root travel over one stride, built so the foot on the floor does not slide.
  const WALK = (() => {
    const N = 240, root = new Float32Array(N + 1);
    for (let k = 0; k < N; k++) {
      const p = k / N, q = (k + 1) / N, a = leg(p), b = leg((p + 0.5) % 1);
      const nearDown = a.low <= b.low;
      const now = nearDown ? a.cx : b.cx, next = nearDown ? leg(q % 1).cx : leg((q + 0.5) % 1).cx;
      root[k + 1] = root[k] + Math.max(0, now - next);
    }
    return { root, stride: root[N], N };
  })();
  const walkX = t => { const c = t / CYCLE, f = c - Math.floor(c), k = f * WALK.N, k0 = Math.floor(k); return Math.floor(c) * WALK.stride + WALK.root[k0] + (WALK.root[k0 + 1] - WALK.root[k0]) * (k - k0); };
  const SPEED = WALK.stride / CYCLE;
  function arm(sh, q) {
    const a = -0.85 * (hipFlex(q) - 10 * D2R), bend = (14 + 18 * clamp(a / (20 * D2R))) * D2R, f = a + bend;
    const elbow = [sh[0] + BODY.upper * Math.sin(a), sh[1] - BODY.upper * Math.cos(a)];
    const wrist = [elbow[0] + BODY.fore * Math.sin(f), elbow[1] - BODY.fore * Math.cos(f)];
    return { elbow, wrist, hand: [wrist[0] + BODY.hand * Math.sin(f), wrist[1] - BODY.hand * Math.cos(f)] };
  }
  function pose(t) {
    const phi = (t / CYCLE) % 1, near = leg(phi), far = leg((phi + 0.5) % 1);
    const hy = -Math.min(near.low, far.low), lean = (5 + 1.5 * Math.cos(2 * TAU * phi)) * D2R;
    const sh = [BODY.torso * Math.sin(lean), hy + BODY.torso * Math.cos(lean)];
    const add = (pt) => [pt[0], pt[1] + hy];
    const L = o => ({ knee: add(o.knee), ankle: add(o.ankle), heel: add(o.heel), toe: add(o.toe) });
    return { hy, sh, head: [sh[0] + 0.04, sh[1] + 0.115], near: L(near), far: L(far), armN: arm(sh, phi), armF: arm(sh, (phi + 0.5) % 1) };
  }
  const tcap = (px, py, a, b, r1, r2) => {
    const pax = px - a[0], pay = py - a[1], bax = b[0] - a[0], bay = b[1] - a[1];
    const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay || 1));
    return Math.hypot(pax - bax * h, pay - bay * h) - (r1 + (r2 - r1) * h);
  };
  // Signed distances (body heights) at local point (x, y): [near limbs, torso + head, far limbs].
  function body(P, x, y) {
    const hip = [0, P.hy], waist = [P.sh[0] * 0.35, P.hy + 0.1], chest = [P.sh[0] * 0.85, P.sh[1] - 0.04];
    const legD = (l, s) => Math.min(tcap(x, y, hip, l.knee, 0.066 * s, 0.047 * s), tcap(x, y, l.knee, l.ankle, 0.048 * s, 0.03 * s), tcap(x, y, l.heel, l.toe, 0.026 * s, 0.019 * s));
    const armD = (a, s) => Math.min(tcap(x, y, P.sh, a.elbow, 0.038 * s, 0.03 * s), tcap(x, y, a.elbow, a.wrist, 0.03 * s, 0.024 * s), tcap(x, y, a.wrist, a.hand, 0.027 * s, 0.02 * s));
    const head = Math.hypot((x - P.head[0]) / 0.92, (y - P.head[1]) / 1.08) - 0.07;
    const nose = Math.hypot(x - P.head[0] - 0.066, y - P.head[1] + 0.012) - 0.017;
    const trunk = Math.min(tcap(x, y, hip, waist, 0.076, 0.068), tcap(x, y, waist, chest, 0.07, 0.086), tcap(x, y, P.sh, [P.head[0] - 0.01, P.head[1] - 0.05], 0.034, 0.032), head, nose);
    return [Math.min(legD(P.near, 1), armD(P.armN, 1)), trunk, Math.min(legD(P.far, 0.96), armD(P.armF, 0.94))];
  }
  // Figure value at screen point (X, Y): feet at (fx, groundY), height figH (screen units, Y down).
  // Near limbs brightest, then the body, then the far side.
  function figure(X, Y, P, fx, groundY, figH, cv) {
    const x = (X - fx) / figH, y = (groundY - Y) / figH;
    if (x < -0.5 || x > 0.55 || y < -0.05 || y > 1.08) return 0;
    const [dl, dt, df] = body(P, x, y), e = cv / figH * 0.6;
    const core = d => clamp(-d / 0.03);
    if (dl < e) return (0.8 + 0.2 * core(dl)) * ss(e, -e, dl) + (dl > -e ? 0.55 * ss(e, -e, Math.min(dt, df)) * 0.6 : 0);
    if (dt < e) return (0.55 + 0.17 * core(dt)) * ss(e, -e, dt) + (dt > -e && df < 0 ? 0.2 : 0);
    if (df < e) return (0.36 + 0.1 * core(df)) * ss(e, -e, df);
    return 0;
  }

  // Gallery: wall, pilasters, cornice, floor seams. off scrolls it (tracking shot); scale sizes it.
  function gallery(X, Y, groundY, off, scale) {
    if (Y > groundY) {
      const seam = Math.abs(((X + off) / (0.3 * scale)) % 1) < 0.04 || Math.abs(Y - groundY - 0.06 * scale) < 0.005;
      return seam ? 0.1 : 0.17 + 0.05 * (Y - groundY) / scale;
    }
    let v = 0.07;
    const px = ((X + off) / (0.62 * scale) % 1 + 1) % 1;
    if (px < 0.1) v = 0.15 + 0.05 * Math.sin(px * 31);                                   // pilaster
    if (Math.abs(Y - (groundY - 0.03 * scale)) < 0.012 * scale) v = 0.22;                // skirting
    const top = groundY - 0.95 * scale;
    if (Y < top && Y > top - 0.05 * scale) v = 0.2;                                      // cornice
    return v;
  }

  // One frame of the sequence at T seconds into the loop. X right, Y down, centred on the frame.
  const PLINTH = { x: 0.74, w: 0.2, h: 0.25 };
  function sequence(u, v, a, cv, T) {
    const shot = Math.min(2, Math.floor(T / 3)), t = T % 3;
    const X = (u - 0.5) * a, Y = v - 0.5;
    if (shot === 0) {
      const g0 = 0.4, figH = 0.5;
      let val = gallery(X, Y, g0, 0.2, figH * 1.2);
      const lamp = Math.exp(-(Math.pow((X - PLINTH.x) / 0.22, 2) + Math.pow((Y + 0.02) / 0.34, 2)));
      if (Y < g0) val = Math.max(val, 0.07 + 0.2 * lamp);                                  // light on the plinth
      if (Math.abs(X - PLINTH.x) < PLINTH.w / 2 && Y > g0 - PLINTH.h && Y < g0) val = Y < g0 - PLINTH.h + 0.02 ? 0.42 : 0.27;
      const fx = -1.32 + (walkX(t) - walkX(0)) * figH;
      if (Y > g0 - 0.01 && Y < g0 + 0.025 && Math.abs(X - fx - 0.03) < 0.1) val *= 0.5;       // contact shadow
      return Math.max(val, figure(X, Y, pose(t), fx, g0, figH, cv));
    }
    if (shot === 1) {
      const g0 = 0.43, figH = 0.72, cam = t * SPEED * figH;
      const fx = -0.38 + (walkX(t) - t * SPEED) * figH;
      let val = gallery(X, Y, g0, cam, figH * 1.05);
      if (Y > g0 - 0.01 && Y < g0 + 0.035 && Math.abs(X - fx - 0.05) < 0.2) val *= 0.5;
      return Math.max(val, figure(X, Y, pose(t + 0.37), fx, g0, figH, cv));
    }
    // close-up: gallery lights out of focus behind the bust, pulling sharper as the light comes up
    const focus = ss(0.1, 0.6, t / 3);
    let val = 0.03;
    for (let n = 0; n < 9; n++) {
      const bx = (hash(n, 1, 9) - 0.5) * a, by = hash(n, 2, 9) * 0.8 - 0.45, edge = 0.025 + 0.06 * (1 - focus), r = 0.05 + 0.05 * hash(n, 4, 9);
      val = Math.max(val, (0.1 + 0.12 * hash(n, 3, 9)) * ss(r + edge, r - edge, Math.hypot(X - bx, Y - by)));
    }
    return val;
  }
  // The bust in shot 1 (small, on the plinth) and shot 3 (close-up, orbiting, light coming up).
  function sequenceMesh(g, r, T, gain = 1) {
    if (!DAVID) return;
    const shot = Math.min(2, Math.floor(T / 3)), t = T % 3, a = r.w * CELL / r.h;
    const look = { keyDir: FRONT_KEY, palette: MARBLE, equalize: [0.1, 1, 0.8], smooth: 0.6, gain, ss: 2 };
    if (shot === 0) renderMesh(g, r, DAVID, { ...look, yaw: -0.75, size: 0.3, cx: PLINTH.x / a + 0.5, cy: 0.5 + 0.4 - PLINTH.h - 0.14, key: 0.9 });
    // close-up: forehead curls to chin, turning slowly through the frontal view as the light comes up
    if (shot === 2) renderMesh(g, r, DAVID, { ...look, yaw: (-55 + 20 * t / 3) * D2R, pitch: 0.05, size: 2.3, cx: 0.5, cy: 0.87, key: 0.15 + 0.85 * ease(t / 1.2) });
  }

  function alignerr(g, ui, t) {
    if (!DAVID) loadDavid();
    const T = t % LOOP, shot = Math.min(2, Math.floor(T / 3)), k = (T % 3) / 3, info = SHOTS[shot];
    field(g, VIEW, (u, v, a, cv) => sequence(u, v, a, cv, T), 1, 2);
    sequenceMesh(g, VIEW, T);
    g.frames.push([VIEW.x - 0.5, VIEW.y - 0.5, VIEW.w + 1, VIEW.h + 1, INK.dim]);
    // composition guides: thirds, faint, only where the picture is dark
    const dot = (i, j) => { if (g.val[(VIEW.y + j) * FC + VIEW.x + i] < 0.2) g.put(VIEW.x + i, VIEW.y + j, '·', INK.frame); };
    for (let j = 1; j < VIEW.h; j += 2) for (const i of [Math.round(VIEW.w / 3), Math.round(VIEW.w * 2 / 3)]) dot(i, j);
    for (let i = 1; i < VIEW.w; i += 3) for (const j of [Math.round(VIEW.h / 3), Math.round(VIEW.h * 2 / 3)]) dot(i, j);
    // annotation, burnt into the frame like a review overlay
    const typed = s => s.slice(0, Math.ceil(clamp(k * 4) * s.length));
    const f = Math.floor(T * 24), tc = `00:00:${String(Math.floor(f / 24)).padStart(2, '0')}:${String(f % 24).padStart(2, '0')}`;
    ui.tag(3, 2, ` SHOT ${shot + 1}/3 `, INK.fg);
    ui.text(2, 11, [info.size, info.camera, `DOF ${info.depth}`, info.framing].map(typed).join(' · '), INK.dim);
    ui.text(54 - tc.length, 11, tc, BLUE[4]);
    // timeline with the cuts marked, and the note being written
    const x0 = 2, tw = 52, done = (T / LOOP) * tw;
    for (let x = 0; x < tw; x++) ui.put(x0 + x, 12, x < done ? '━' : '─', x < done ? BLUE[3] : INK.frame);
    for (const c of [1, 2]) ui.put(x0 + Math.round(tw * c / 3), 12, '┼', INK.fg);
    const note = typed(info.story);
    ui.text(x0, 13, note, INK.fg);
    if (Math.floor(t * 3) % 2 === 0) ui.put(x0 + note.length, 13, '_', INK.fg);
  }

  /* =====================================================================================
     Outlier: a prompt, a response, the ratings, and the reward climbing.
     ===================================================================================== */
  const EXAMPLES = [
    { d: 0, q: 'Summarize the quarter\'s revenue drivers', a: ['Volume grew while prices held, and churn', 'fell for a third straight quarter.'], r: [0.92, 0.84, 0.8], s: '✓ ACCEPTED' },
    { d: 1, q: 'Write a tagline for a solar lamp', a: ['Light that charges on sunshine,', 'not on the grid.'], r: [0.74, 0.95, 0.88], s: '✎ REWRITTEN' },
    { d: 2, q: 'Describe the mood of this opening shot', a: ['Cold blue dawn, a slow push-in,', 'one figure at the end of the pier.'], r: [0.86, 0.9, 0.94], s: '✓ ACCEPTED' }
  ];
  const REWARD = { x: 82, y: 25, w: 26, h: 10 };
  function outlier(g, ui, t) {
    const cycle = 6.4, k = Math.floor(t / cycle) % EXAMPLES.length, p = t % cycle, ex = EXAMPLES[k];
    let x = 4;
    ['BUSINESS', 'ADVERTISING', 'CREATIVE'].forEach((d, i) => { const s = `[${d}]`; ui.text(x, 2, s, i === ex.d ? INK.fg : INK.frame); x += s.length + 2; });
    const tq = clamp(p / 1.3), ta = clamp((p - 1.5) / 1.5), total = ex.a.join('').length;
    ui.put(4, 4, '>', BLUE[3]); ui.text(6, 4, ex.q.slice(0, Math.floor(tq * ex.q.length)), INK.fg);
    ui.put(4, 5, '<', INK.dim);
    let left = Math.floor(ta * total);
    ex.a.forEach((line, i) => { ui.text(6, 5 + i, line.slice(0, Math.max(0, left)), INK.soft); left -= line.length; });
    if (p < 3.1 && Math.floor(t * 3) % 2 === 0) {
      const typed = Math.floor(ta * total), first = typed <= ex.a[0].length;
      if (p < 1.4) ui.put(6 + Math.floor(tq * ex.q.length), 4, '_', INK.fg);
      else ui.put(6 + (first ? typed : typed - ex.a[0].length), first ? 5 : 6, '_', INK.fg);
    }
    // ratings: bars on the art grid, with a light running along the filled part
    const tf = ease((p - 3.3) / 1.1), bx = 32, bw = 44;
    ['FACTUALITY', 'RELEVANCE', 'QUALITY'].forEach((lab, i) => {
      ui.text(4, 8 + i, lab, INK.dim);
      const fill = bw * ex.r[i] * tf, y = (8 + i) * KY;
      for (let c = 0; c < bw; c++) {
        const on = c < fill, shine = Math.exp(-Math.pow((c - ((t * 30 + i * 9) % (bw + 20)) + 10) / 4, 2));
        for (const dy of [0, 1]) g.shade(bx + c, y + dy, on ? 0.5 + 0.3 * (c / bw) + 0.2 * shine : (dy ? 0.07 : 0));
      }
    });
    if (p > 4.7) ui.text(4, 12, ex.s, ex.s[0] === '✓' ? BLUE[4] : INK.fg);
    // reward over training steps: drawn as it arrives
    ui.text(41, 7, 'REWARD', INK.dim);
    const r = REWARD, prog = clamp((t % (cycle * 3)) / (cycle * 3)) * 0.85 + 0.15;
    const curve = c => 0.18 + 0.66 * (1 - Math.exp(-3.2 * c)) + 0.06 * Math.sin(c * 23) * (1 - c);
    for (let i = 0; i < r.w; i++) {
      const c = i / (r.w - 1); if (c > prog) break;
      const yv = r.y + r.h - 1 - Math.round(curve(c) * (r.h - 1));
      for (let j = yv + 1; j < r.y + r.h; j++) g.shade(r.x + i, j, 0.1 + 0.12 * (1 - (j - yv) / r.h));
      g.shade(r.x + i, yv, Math.abs(c - prog) < 0.05 ? 1 : 0.7);
    }
    g.frames.push([r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1]);
  }

  /* ---------- Cards ---------- */
  const SPECS = {
    'spacex-super-intelligence': {
      title: 'SPACEX SUPER INTELLIGENCE', when: '04.2026 → NOW', where: 'STARBASE, TX · REMOTE', scene: spacex, still: 29,
      big: 5700, suffix: '+', label: ['TASKS', 'SUBMITTED'], labelX: 42,
      sub: [['700+', 'HOURS'], ['1,400+', 'QUEUES'], ['4', 'MODALITIES']],
      bullets: ['Express Lane badge for P0 video evaluations', '307 3D assets & game prototypes judged', 'Blind side-by-side tests vs competitor models']
    },
    alignerr: {
      title: 'ALIGNERR', when: '03.2025 → 04.2026', where: 'FREMONT, CA · REMOTE', scene: alignerr, still: 26,
      big: 50, suffix: '+', label: ['PROJECTS', 'EVALUATED & ANNOTATED'], labelX: 26,
      sub: [['', 'FRAMES'], ['', 'SEQUENCES'], ['', 'NARRATIVE'], ['', 'COMPOSITION']],
      bullets: ['Temporal structure, narrative flow, composition', 'Key visual attributes across frames & sequences', 'AI evaluation for Netflix']
    },
    outlier: {
      title: 'OUTLIER', when: '10.2024 → 04.2026', where: 'OAKLAND, CA · REMOTE', scene: outlier, still: 31,
      word: 'RLHF', label: ['TRAINING DATA', 'PROMPTS & RESPONSES'], labelX: 31,
      sub: [['', 'BUSINESS'], ['', 'ADVERTISING'], ['', 'CREATIVE']],
      bullets: ['Rated factuality, relevance and quality', 'Wrote and refined prompts and responses', 'Models for Meta, OpenAI and xAI']
    }
  };

  function compose(ui, art, spec, t) {
    ui.clear(); art.clear();
    ui.box(0, 0, COLS, ROWS, INK.frame);
    ui.tag(2, 0, ` ${spec.title} `, INK.fg);
    ui.tag(COLS - spec.when.length - 4, 0, ` ${spec.when} `, INK.dim);
    ui.tag(COLS - spec.where.length - 4, ROWS - 1, ` ${spec.where} `, INK.dim);
    spec.scene(art, ui, t);
    ui.rule(14, INK.frame);
    const shown = spec.word || Math.round(spec.big * ease((t - 0.3) / 1.2)).toLocaleString('en-US') + spec.suffix;
    big(ui, 4, 15, shown, INK.fg);
    ui.text(spec.labelX, 15, spec.label[0], INK.fg); ui.text(spec.labelX, 16, spec.label[1], INK.dim);
    let x = 4;
    spec.sub.forEach(([n, w], i) => {
      if (i) { ui.put(x, 18, '·', INK.frame); x += 2; }
      if (n) { ui.text(x, 18, n, BLUE[4]); x += n.length + 1; }
      ui.text(x, 18, w, INK.dim); x += w.length + 1;
    });
    ui.rule(19, INK.frame);
    spec.bullets.forEach((b, i) => { ui.put(4, 20 + i, '◆', BLUE[3]); ui.text(6, 20 + i, b, INK.fg); });
  }

  // Decode-in: ui cells scramble through the ramp before they settle; art fades in in grains.
  function decode(ui, art, t) {
    if (t > 0.75) return;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x; if (ui.ch[i] === ' ' || ui.ch[i] === NBSP) continue;
      const at = 0.08 + hash(x, y, 11) * 0.42 + (x / COLS) * 0.12;
      if (t < at - 0.14) ui.ch[i] = ' ';
      else if (t < at) { ui.ch[i] = RAMP[1 + Math.floor(hash(x, y, Math.floor(t * 30)) * (RAMP.length - 1))]; ui.col[i] = INK.frame; }
    }
    for (let i = 0; i < FC * FR; i++) if (art.ch[i] !== ' ' && t < 0.1 + hash(i, 3, 5) * 0.55 + (i % FC) / FC * 0.1) art.ch[i] = ' ';
  }

  const LINES = { '─': [1, 0, 1, 0], '━': [1, 0, 1, 0], '│': [0, 1, 0, 1], '┌': [0, 0, 1, 1], '┐': [1, 0, 0, 1], '└': [0, 1, 1, 0], '┘': [1, 1, 0, 0], '├': [0, 1, 1, 1], '┤': [1, 1, 0, 1], '┼': [1, 1, 1, 1] };

  function mount(canvas) {
    const ctx = canvas.getContext('2d');
    const ui = new Grid(COLS, ROWS), art = new Grid(FC, FR);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spec = null, t0 = 0, raf = 0, last = 0, fs = 12, cw = 7.2, chh = 15.6, dpr = 1;
    const family = '"DM Mono", ui-monospace, "SFMono-Regular", Menlo, monospace';
    const fontReady = document.fonts ? document.fonts.load('500 12px "DM Mono"').catch(() => {}) : Promise.resolve();

    function fit(fontSize) {
      fs = fontSize; dpr = Math.min(2, devicePixelRatio || 1);
      ctx.font = `500 ${fs}px ${family}`;
      cw = Math.ceil(ctx.measureText('0').width * 4) / 4 || fs * 0.6; chh = Math.round(fs * 1.32);
      const w = Math.ceil(cw * COLS), h = chh * ROWS;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      if (spec) draw(performance.now());
      return { width: w, height: h };
    }
    function paint() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      // art layer: small glyphs, batched by colour
      const fw = cw / KX, fh = chh / KY;
      ctx.font = `500 ${(fs * 0.52).toFixed(2)}px ${family}`;
      const buckets = new Map();
      for (let i = 0; i < FC * FR; i++) if (art.ch[i] !== ' ') { const c = art.col[i]; (buckets.get(c) || buckets.set(c, []).get(c)).push(i); }
      for (const [color, list] of buckets) {
        ctx.fillStyle = color;
        for (const i of list) ctx.fillText(art.ch[i], (i % FC) * fw + fw / 2, Math.floor(i / FC) * fh + fh / 2 + 0.25);
      }
      ctx.lineWidth = 1;
      for (const [x, y, w, h, color] of art.frames) { ctx.strokeStyle = color || INK.frame; ctx.strokeRect(Math.round(x * fw) + 0.5, Math.round(y * fh) + 0.5, Math.round(w * fw), Math.round(h * fh)); }
      // ui layer on top
      ctx.font = `500 ${fs}px ${family}`;
      const lw = Math.max(1, Math.round(fs / 12));
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x, c = ui.ch[i]; if (c === ' ') continue;
        const px = x * cw, py = y * chh;
        if (ui.bg[i]) { ctx.fillStyle = '#000'; ctx.fillRect(px, py, cw + 0.5, chh); }
        if (c === NBSP) continue;
        ctx.fillStyle = ui.col[i];
        if (c === '█') ctx.fillRect(px, py, cw + 0.5, chh + 0.5);
        else if (c === '▀') ctx.fillRect(px, py, cw + 0.5, chh / 2 + 0.5);
        else if (c === '▄') ctx.fillRect(px, py + chh / 2, cw + 0.5, chh / 2 + 0.5);
        else if (LINES[c]) {
          const [l, u, r, d] = LINES[c], mx = Math.round(px + cw / 2), my = Math.round(py + chh / 2), th = c === '━' ? lw * 2 : lw;
          if (l) ctx.fillRect(px, my, mx - px + th, th);
          if (r) ctx.fillRect(mx, my, px + cw - mx + 0.5, th);
          if (u) ctx.fillRect(mx, py, th, my - py + th);
          if (d) ctx.fillRect(mx, my, th, py + chh - my + 0.5);
        } else ctx.fillText(c, px + cw / 2, py + chh / 2 + 0.5);
      }
    }
    function draw(now, at) {
      const t = at ?? (reduce ? spec.still : Math.max(0, (now - t0) / 1000));   // rAF time can predate show()
      compose(ui, art, spec, t);
      if (!reduce && at === undefined) decode(ui, art, t);
      paint();
    }
    function loop(now) {
      raf = 0;
      if (!spec) return;
      if (now - last > 40) { last = now; draw(now); }   // about 24 frames a second, an ASCII cadence
      if (!reduce) raf = requestAnimationFrame(loop);
    }
    return {
      fit,
      show(slug) {
        spec = SPECS[slug] || null; if (!spec) return;
        t0 = performance.now(); last = 0;
        fontReady.then(() => { fit(fs); if (!raf && spec) raf = requestAnimationFrame(loop); });
        // the David mesh loads on first use; a still frame is drawn again once it is in
        if (spec.scene === alignerr && !DAVID) loadDavid().then(() => { if (spec && spec.scene === alignerr && reduce) draw(performance.now()); });
      },
      // draw one moment (seconds into the card) and stop: used for stills and review
      frame(slug, at) { spec = SPECS[slug]; if (raf) cancelAnimationFrame(raf); raf = 0; return fontReady.then(() => (spec.scene === alignerr ? loadDavid() : null)).then(() => { fit(fs); draw(0, at); }); },
      hide() { spec = null; if (raf) cancelAnimationFrame(raf); raf = 0; },
      cols: COLS, rows: ROWS
    };
  }

  window.AsciiCards = { mount, has: slug => !!SPECS[slug], preload: loadDavid };
})();
