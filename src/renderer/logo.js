// Pomo's logo: a cut-paper ouroboros shaped like a figure eight. The big loop
// is focus, the small loop is the break, and the snake bites its own tail.
// Drawn as SVG so it can take the colours of whatever theme is active.

(function (root) {
  const CX = 452, CY = 512, A = 318, BIG = 1.32, YS = 1.18;
  const W0 = 112, W1 = 18, T1 = 0.978, N = 640;
  const HS = W0 * 1.22;

  function lem(t) {
    const u = 2 * Math.PI * t;
    const d = 1 + Math.sin(u) ** 2;
    let x = (A * Math.cos(u)) / d;
    let y = (A * Math.sin(u) * Math.cos(u)) / d;
    if (x > 0) { x *= BIG; y *= BIG; }
    return [CX + x, CY + y * YS];
  }

  // Small seeded random so every render cuts the paper the same way.
  function rand(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // The geometry never changes, so build it once.
  const G = (() => {
    const head0 = lem(T1);
    let t = T1;
    while (Math.hypot(lem(t)[0] - head0[0], lem(t)[1] - head0[1]) < 0.62 * HS) t += 0.0005;
    const t0 = t - 1;
    const P = [], T = [], Nn = [];
    for (let i = 0; i <= N; i++) P.push(lem(t0 + ((T1 - t0) * i) / N));
    for (let i = 0; i <= N; i++) {
      const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, N)];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      T.push([dx / L, dy / L]); Nn.push([-dy / L, dx / L]);
    }
    const width = (i) => {
      const u = i / N;
      let w = W1 + (W0 - W1) * Math.sqrt(u);
      if (u > 0.93) w *= 1 - 0.1 * ((u - 0.93) / 0.07);
      return w;
    };
    const side = (i) => (P[i][0] > CX - 2 ? 'focus' : 'brk');
    return { P, T, N: Nn, width, side };
  })();

  const off = (i, k, extra = 0) => {
    const w = G.width(i) / 2 + extra;
    return [G.P[i][0] + G.N[i][0] * w * k, G.P[i][1] + G.N[i][1] * w * k];
  };

  // Scissor cuts: keep a point every ~14px and nudge it, so edges are short straight cuts.
  function cut(points, rnd, step = 14, wob = 1.3) {
    const out = [];
    let acc = step;
    for (let i = 0; i < points.length; i++) {
      if (i > 0) acc += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      if (acc >= step || i === points.length - 1) {
        out.push([points[i][0] + (rnd() - 0.5) * 2 * wob, points[i][1] + (rnd() - 0.5) * 2 * wob]);
        acc = 0;
      }
    }
    return out;
  }
  const pts = (arr) => arr.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

  function strand(a, b, extra = 0, k0 = -1, k1 = 1) {
    const left = [], right = [];
    for (let i = a; i <= b; i++) { left.push(off(i, k1, extra)); right.push(off(i, k0, extra)); }
    return left.concat(right.reverse());
  }
  function sideBand(a, b, inner, outer, k) {
    const one = [], two = [];
    for (let i = a; i <= b; i++) {
      const w = G.width(i) / 2;
      one.push([G.P[i][0] + G.N[i][0] * (w + inner) * k, G.P[i][1] + G.N[i][1] * (w + inner) * k]);
      two.push([G.P[i][0] + G.N[i][0] * (w + outer) * k, G.P[i][1] + G.N[i][1] * (w + outer) * k]);
    }
    return one.concat(two.reverse());
  }
  // Contiguous runs of the same colour between a and b.
  function runs(a, b) {
    const out = [];
    let s = a;
    for (let i = a + 1; i <= b; i++) {
      if (G.side(i) !== G.side(s) || i === b) {
        out.push([s, Math.min(i + 1, b), G.side(s)]);
        s = i;
      }
    }
    return out;
  }
  function bandIdx() {
    const idx = [];
    let acc = 0;
    for (let i = 1; i < N; i++) {
      acc += Math.hypot(G.P[i][0] - G.P[i - 1][0], G.P[i][1] - G.P[i - 1][1]);
      const u = i / N;
      if (acc >= 52 && u > 0.05 && u < 0.915) { idx.push(i); acc = 0; }
    }
    return idx;
  }
  function band(i, rnd) {
    const w = (G.width(i) / 2) * 0.62, bw = Math.max(2.4, G.width(i) * 0.07) / 2;
    const [x, y] = G.P[i], [nx, ny] = G.N[i], [tx, ty] = G.T[i];
    const j = () => (rnd() - 0.5) * 2.2;
    return [
      [x + nx * w + tx * bw + j(), y + ny * w + ty * bw + j()],
      [x - nx * w + tx * bw + j(), y - ny * w + ty * bw + j()],
      [x - nx * w - tx * bw + j(), y - ny * w - ty * bw + j()],
      [x + nx * w - tx * bw + j(), y + ny * w - ty * bw + j()],
    ];
  }

  function headParts() {
    const [hx, hy] = G.P[N], [ex, ey] = G.P[0];
    let tx = ex - hx, ty = ey - hy; const L = Math.hypot(tx, ty); tx /= L; ty /= L;
    const nx = -ty, ny = tx;
    const side = nx * (CX - hx) + ny * (CY - hy) > 0 ? 1 : -1;
    const H = (px, py) => [hx + tx * px * HS + nx * -side * py * HS, hy + ty * px * HS + ny * -side * py * HS];
    const curve = (c, steps = 14) => {
      const out = [];
      for (let j = 0; j < c.length - 1; j++) {
        const p0 = c[Math.max(j - 1, 0)], p1 = c[j], p2 = c[j + 1], p3 = c[Math.min(j + 2, c.length - 1)];
        for (let s = 0; s < steps; s++) {
          const t = s / steps, t2 = t * t, t3 = t2 * t;
          const f = (k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
          out.push(H(f(0), f(1)));
        }
      }
      const l = c[c.length - 1]; out.push(H(l[0], l[1]));
      return out;
    };
    return {
      upper: curve([[-0.45, 0.48], [0, 0.6], [0.5, 0.5], [0.95, 0.28], [1.08, 0.12], [0.86, 0.05], [0.52, -0.04], [0.1, -0.02], [-0.45, 0]]),
      lower: curve([[-0.45, -0.02], [0.1, -0.06], [0.5, -0.1], [0.8, -0.2], [0.86, -0.32], [0.5, -0.42], [0, -0.44], [-0.45, -0.4]]),
      mouth: curve([[0.52, -0.04], [0.95, 0.06], [0.86, -0.28], [0.52, -0.1]]),
      eye: H(0.3, 0.28), nostril: H(0.86, 0.2),
    };
  }

  // First plain colour in a CSS background (themes can use gradients).
  function solid(bg) {
    if (!bg) return '#e8aa2e';
    if (!/gradient\(/.test(bg)) return bg;
    const m = bg.match(/#[0-9a-f]{3,8}|hsla?\([^)]*\)|rgba?\([^)]*\)/gi);
    return m ? m[0] : '#e8aa2e';
  }

  const DEFAULT_COLORS = { ground: '#e8aa2e', focus: '#d63c2c', brk: '#2e6a3e', band: '#f6cc5c', eye: '#f6cc5c' };

  /**
   * colors: { ground, focus, brk, band, eye }
   * opts: { rounded: true, paper: true, id: 'a' }  paper=false for tiny sizes
   */
  function svg(colors = {}, opts = {}) {
    const c = Object.assign({}, DEFAULT_COLORS, colors);
    c.ground = solid(c.ground);
    const rounded = opts.rounded !== false, paper = opts.paper !== false, id = opts.id || 'pomo';
    const rnd = rand(7);
    const fill = (k) => (k === 'focus' ? c.focus : c.brk);
    const dark = `color-mix(in srgb, ${c.focus} 45%, #120808)`;
    const parts = [];
    const poly = (p, f, extra = '') => parts.push(`<polygon points="${pts(p)}" fill="${f}" ${extra}/>`);
    const h = headParts();

    // lower jaw and the inside of the mouth sit under the tail tip
    parts.push(`<g ${paper ? `filter="url(#${id}-lift)"` : ''}>`);
    poly(cut(h.lower, rnd, 10, 0.8), c.focus);
    poly(h.mouth, dark);
    for (const [a, b, k] of runs(0, N)) poly(cut(strand(a, b), rnd), fill(k));
    const bands = bandIdx();
    for (const i of bands) poly(band(i, rnd), c.band);
    parts.push('</g>');

    // the later strand at the crossing goes over, with a gap cut around it
    const win = [];
    for (let i = Math.floor(N / 2); i < N; i++) if (Math.abs(G.P[i][0] - CX) < G.width(i) * 1.6) win.push(i);
    if (win.length) {
      const a0 = win[0], a1 = win[win.length - 1];
      poly(sideBand(a0, a1, -1, 18, 1), c.ground);
      poly(sideBand(a0, a1, -1, 18, -1), c.ground);
      parts.push(`<g ${paper ? `filter="url(#${id}-lift)"` : ''}>`);
      for (const [a, b, k] of runs(a0, a1)) poly(cut(strand(a, b), rnd), fill(k));
      for (const i of bands) if (i >= a0 && i <= a1) poly(band(i, rnd), c.band);
      parts.push('</g>');
    }

    // upper jaw, eye and nostril on top
    parts.push(`<g ${paper ? `filter="url(#${id}-lift)"` : ''}>`);
    poly(cut(h.upper, rnd, 10, 0.8), c.focus);
    const r = 0.12 * HS;
    parts.push(`<circle cx="${h.eye[0].toFixed(1)}" cy="${h.eye[1].toFixed(1)}" r="${r.toFixed(1)}" fill="${c.eye}"/>`);
    parts.push(`<ellipse cx="${h.eye[0].toFixed(1)}" cy="${h.eye[1].toFixed(1)}" rx="${(r * 0.26).toFixed(1)}" ry="${(r * 0.72).toFixed(1)}" fill="${dark}"/>`);
    parts.push(`<circle cx="${h.nostril[0].toFixed(1)}" cy="${h.nostril[1].toFixed(1)}" r="${(0.03 * HS).toFixed(1)}" fill="${dark}"/>`);
    parts.push('</g>');

    const defs = paper ? `
      <filter id="${id}-lift" x="-10%" y="-10%" width="130%" height="130%">
        <feDropShadow dx="7" dy="9" stdDeviation="7" flood-color="#000" flood-opacity="0.38"/>
      </filter>
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 0.62"/>
      </filter>` : '';
    const clip = rounded ? `<clipPath id="${id}-clip"><rect width="1024" height="1024" rx="210"/></clipPath>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">` +
      `<defs>${clip}${defs}</defs>` +
      `<g ${rounded ? `clip-path="url(#${id}-clip)"` : ''}>` +
      `<rect width="1024" height="1024" fill="${c.ground}"/>` +
      parts.join('') +
      (paper ? `<rect width="1024" height="1024" filter="url(#${id}-grain)" opacity="0.5" style="mix-blend-mode:multiply"/>` : '') +
      `</g></svg>`;
  }

  // Theme object (from themes.js) -> logo colours.
  function themeColors(t) {
    return { ground: t.bg, focus: t.focus, brk: t.short, band: t.long, eye: t.long };
  }

  const api = { svg, themeColors, DEFAULT_COLORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PomoLogo = api;
})(typeof window !== 'undefined' ? window : globalThis);
