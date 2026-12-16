// Drawing the carrom board, the coins and the striker on a canvas.
// All sizes come from the board measurements served by /api/board (mm).
// Everything is drawn by code; there are no image files.

import { woodPattern } from './wood.js';

const FRAME_WOOD = '#6b3518';
const SURFACE_WOOD = '#ecd09a';
const INK = '#2a1a10';
const RED = '#c22a2a';

export const PIECE_STYLE = {
  white: { base: '#f3e8cf', ring: 'rgba(120,90,50,0.45)', edge: '#c9b48a' },
  black: { base: '#2e2019', ring: 'rgba(255,230,200,0.22)', edge: '#120b07' },
  queen: { base: '#cc2b31', ring: 'rgba(255,220,200,0.45)', edge: '#7d1216' },
  striker: { base: '#f8f3e7', ring: 'rgba(40,80,160,0.55)', edge: '#bdb19a' },
};

// A view maps board millimetres to canvas pixels.
export function makeView(spec, cx, cy, size) {
  const total = spec.play + 2 * spec.frame;
  const s = size / total;
  return {
    s,
    cx,
    cy,
    x: (mm) => cx + mm * s,
    y: (mm) => cy + mm * s,
    toMM: (px, py) => ({ x: (px - cx) / s, y: (py - cy) / s }),
  };
}

function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
}

export function drawBoard(c, spec, v) {
  const h = spec.play / 2;
  const f = spec.frame;
  const S = v.s;
  // Frame.
  c.save();
  c.shadowColor = 'rgba(40,15,0,0.45)';
  c.shadowBlur = 30 * S;
  c.shadowOffsetY = 14 * S;
  c.fillStyle = woodPattern(c, FRAME_WOOD, v.x(-h - f), v.y(-h - f), 260 * S, 5);
  c.beginPath();
  c.roundRect(v.x(-h - f), v.y(-h - f), (spec.play + 2 * f) * S, (spec.play + 2 * f) * S, 18 * S);
  c.fill();
  c.restore();
  // Polished edge of the frame.
  c.save();
  c.strokeStyle = 'rgba(255,220,180,0.25)';
  c.lineWidth = 3 * S;
  c.beginPath();
  c.roundRect(v.x(-h - f + 6), v.y(-h - f + 6), (spec.play + 2 * f - 12) * S, (spec.play + 2 * f - 12) * S, 14 * S);
  c.stroke();
  c.restore();

  // Playing surface.
  c.save();
  c.fillStyle = woodPattern(c, SURFACE_WOOD, v.x(-h), v.y(-h), 300 * S, 9);
  c.fillRect(v.x(-h), v.y(-h), spec.play * S, spec.play * S);
  const g = c.createRadialGradient(v.x(0), v.y(0), 0, v.x(0), v.y(0), h * 1.45 * S);
  g.addColorStop(0, 'rgba(255,245,220,0.25)');
  g.addColorStop(1, 'rgba(90,45,10,0.22)');
  c.fillStyle = g;
  c.fillRect(v.x(-h), v.y(-h), spec.play * S, spec.play * S);
  // Shadow of the cushions on the surface.
  c.strokeStyle = 'rgba(40,15,0,0.35)';
  c.lineWidth = 6 * S;
  c.strokeRect(v.x(-h) + 3 * S, v.y(-h) + 3 * S, (spec.play - 6) * S, (spec.play - 6) * S);
  c.restore();

  c.save();
  c.strokeStyle = INK;
  c.lineWidth = Math.max(1, 1.6 * S);

  // Base lines and their end circles, on all four sides.
  const near = h - spec.base_from_cushion;
  const far = near - spec.base_gap;
  const xm = spec.striker_x_max;
  const br = spec.base_circle_d / 2;
  for (let k = 0; k < 4; k++) {
    c.save();
    c.translate(v.x(0), v.y(0));
    c.rotate((k * Math.PI) / 2);
    for (const d of [near, far]) {
      c.beginPath();
      c.moveTo(-xm * S, d * S);
      c.lineTo(xm * S, d * S);
      c.stroke();
    }
    for (const sx of [-1, 1]) {
      circle(c, sx * xm * S, ((near + far) / 2) * S, br * S);
      c.fillStyle = RED;
      c.fill();
      c.stroke();
      circle(c, sx * xm * S, ((near + far) / 2) * S, br * 0.45 * S);
      c.fillStyle = '#f3dcae';
      c.fill();
    }
    c.restore();
  }

  // Diagonal arrows: from the inner end towards each pocket.
  for (const [px, py] of spec.pockets) {
    const ux = Math.sign(px);
    const uy = Math.sign(py);
    const start = h * Math.SQRT2 - spec.pocket_d * 1.6;
    const end = start - spec.arrow_len;
    const p = (d) => [v.x((ux * d) / Math.SQRT2), v.y((uy * d) / Math.SQRT2)];
    const [ax, ay] = p(start);
    const [bx, by] = p(end);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(ax, ay);
    c.stroke();
    // Arrow head pointing to the pocket.
    const head = 12 * S;
    const ang = Math.atan2(ay - by, ax - bx);
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(ax - head * Math.cos(ang - 0.45), ay - head * Math.sin(ang - 0.45));
    c.moveTo(ax, ay);
    c.lineTo(ax - head * Math.cos(ang + 0.45), ay - head * Math.sin(ang + 0.45));
    c.stroke();
    // An arc around the inner end.
    c.beginPath();
    c.arc(bx, by, 22 * S, ang + Math.PI * 0.35, ang + Math.PI * 1.65);
    c.stroke();
  }

  // Centre design: outer circle, petals, centre circle.
  circle(c, v.x(0), v.y(0), (spec.outer_circle_d / 2) * S);
  c.stroke();
  circle(c, v.x(0), v.y(0), (spec.outer_circle_d / 2 - 5) * S);
  c.stroke();
  c.fillStyle = 'rgba(194,42,42,0.85)';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    c.save();
    c.translate(v.x(0), v.y(0));
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -(spec.centre_circle_d / 2 + 4) * S);
    c.quadraticCurveTo(14 * S, -48 * S, 0, -(spec.outer_circle_d / 2 - 12) * S);
    c.quadraticCurveTo(-14 * S, -48 * S, 0, -(spec.centre_circle_d / 2 + 4) * S);
    c.fill();
    c.restore();
  }
  circle(c, v.x(0), v.y(0), (spec.centre_circle_d / 2) * S);
  c.fillStyle = RED;
  c.fill();
  c.stroke();
  c.restore();

  // Pockets.
  for (const [px, py] of spec.pockets) {
    const r = (spec.pocket_d / 2) * S;
    const gr = c.createRadialGradient(v.x(px), v.y(py), r * 0.1, v.x(px), v.y(py), r);
    gr.addColorStop(0, '#000');
    gr.addColorStop(0.75, '#120804');
    gr.addColorStop(1, '#3a1f0e');
    circle(c, v.x(px), v.y(py), r);
    c.fillStyle = gr;
    c.fill();
    c.strokeStyle = 'rgba(255,220,170,0.35)';
    c.lineWidth = 1.5 * S;
    c.stroke();
  }
}

// Draws one coin, the queen or the striker at board position (x, y) mm.
export function drawPiece(c, spec, v, kind, x, y, opt = {}) {
  const st = PIECE_STYLE[kind];
  const rmm = kind === 'striker' ? spec.striker_d / 2 : spec.coin_d / 2;
  const r = rmm * v.s;
  const px = v.x(x) + (opt.dx || 0);
  const py = v.y(y);
  c.save();
  c.globalAlpha = opt.alpha ?? 1;
  c.shadowColor = 'rgba(30,10,0,0.45)';
  c.shadowBlur = r * 0.5;
  c.shadowOffsetY = r * 0.18;
  circle(c, px, py, r);
  c.fillStyle = st.base;
  c.fill();
  c.restore();
  c.save();
  c.globalAlpha = opt.alpha ?? 1;
  // Slight dome.
  const g = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
  g.addColorStop(0, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  circle(c, px, py, r);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = st.edge;
  c.lineWidth = Math.max(1, r * 0.08);
  c.stroke();
  c.strokeStyle = st.ring;
  c.lineWidth = Math.max(1, r * 0.06);
  for (const k of kind === 'striker' ? [0.78, 0.55, 0.3] : [0.72, 0.45]) {
    circle(c, px, py, r * k);
    c.stroke();
  }
  if (kind === 'striker') {
    c.fillStyle = 'rgba(194,42,42,0.75)';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      circle(c, px + Math.cos(a) * r * 0.42, py + Math.sin(a) * r * 0.42, r * 0.07);
      c.fill();
    }
  }
  if (opt.invalid) {
    circle(c, px, py, r + 3);
    c.strokeStyle = '#e0362c';
    c.lineWidth = 3;
    c.setLineDash([6, 4]);
    c.stroke();
  }
  c.restore();
}

// A small board with its pieces, for lists and the home screen.
export function drawThumb(cv, spec, layout) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth;
  const h = cv.clientHeight;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const v = makeView(spec, w / 2, h / 2, Math.min(w, h) * 0.96);
  drawBoard(c, spec, v);
  for (const p of layout.pieces) drawPiece(c, spec, v, p.kind, p.x, p.y);
}
