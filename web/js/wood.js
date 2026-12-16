// Procedural painted-wood textures. Every texture is drawn by this code;
// no image files are used.

const cache = new Map();

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function parseHex(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

// Lightens (amt > 0) or darkens (amt < 0) a colour; returns an rgba() string.
export function shade(hex, amt, alpha = 1) {
  const [r, g, b] = parseHex(hex);
  const f = (c) =>
    Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgba(${f(r)},${f(g)},${f(b)},${alpha})`;
}

// Lightens or darkens a colour; returns #rrggbb.
export function shadeHex(hex, amt) {
  const [r, g, b] = parseHex(hex);
  const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// A 128 x 128 tile of wood grain in the given paint colour. It repeats
// seamlessly in both directions.
export function woodTile(hex, seed = 1) {
  const key = hex + ':' + seed;
  if (cache.has(key)) return cache.get(key);
  const N = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const rnd = mulberry32(hashString(key));
  g.fillStyle = hex;
  g.fillRect(0, 0, N, N);

  // Broad soft bands of lighter and darker wood.
  for (let i = 0; i < 7; i++) {
    const y = rnd() * N;
    const h = 4 + rnd() * 16;
    g.fillStyle = shade(hex, (rnd() - 0.5) * 0.16, 0.55);
    for (const off of [-N, 0, N]) g.fillRect(0, y + off, N, h);
  }

  // Grain lines. Periods are whole fractions of the tile, so it wraps.
  const TAU = Math.PI * 2;
  for (let i = 0; i < 22; i++) {
    const y0 = rnd() * N;
    const a1 = 0.5 + rnd() * 1.6;
    const k1 = 1 + Math.floor(rnd() * 2);
    const a2 = rnd() * 0.7;
    const k2 = 3 + Math.floor(rnd() * 3);
    const ph = rnd() * TAU;
    g.strokeStyle = shade(hex, -0.2 - rnd() * 0.2, 0.08 + rnd() * 0.16);
    g.lineWidth = 0.4 + rnd() * 0.9;
    for (const off of [-N, 0, N]) {
      g.beginPath();
      for (let x = 0; x <= N; x += 2) {
        const y =
          y0 + off + a1 * Math.sin((TAU * k1 * x) / N + ph) +
          a2 * Math.sin((TAU * k2 * x) / N + ph * 2);
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }

  // Pores.
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(40,20,0,${0.03 + rnd() * 0.06})`;
    g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2.5, 1);
  }
  cache.set(key, cv);
  return cv;
}

// A canvas pattern of the tile, scaled so one tile spans `size` pixels and
// anchored at (x, y), so the grain moves with the piece.
export function woodPattern(ctx, hex, x, y, size, seed = 1) {
  const pat = ctx.createPattern(woodTile(hex, seed), 'repeat');
  if (pat && pat.setTransform && typeof DOMMatrix !== 'undefined') {
    pat.setTransform(new DOMMatrix().translateSelf(x, y).scaleSelf(size / 128));
  }
  return pat;
}
