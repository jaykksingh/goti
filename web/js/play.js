// The play screen: place the striker on the base line, pull back to aim,
// release to shoot.
//
// This is the user interface only. There is no physics engine yet, so a
// shot is a PREVIEW: the striker slides in a straight line, slowing down
// evenly, and stops at its first contact (a coin, a cushion or a pocket).
// Nothing is knocked, nothing rebounds and no coin is pocketed. Real motion,
// collisions, pockets, rules and scoring arrive with the physics engine
// (see docs/ROADMAP.md).

import { makeView, drawBoard, drawPiece } from './board.js';

// Preview motion only: top speed at full power, and an even slowing down.
export const PREVIEW_VMAX = 3500; // mm/s
export const PREVIEW_DECEL = 1200; // mm/s^2
export const MAX_PULL = 220; // mm of pull for full power
export const MIN_POWER = 0.06;

// The smallest s >= 0 at which a point moving from p along unit vector u
// comes within distance R of centre q, or Infinity.
export function rayCircle(px, py, ux, uy, qx, qy, R) {
  const fx = px - qx;
  const fy = py - qy;
  const b = fx * ux + fy * uy;
  const c = fx * fx + fy * fy - R * R;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0 || b > 0) return Infinity;
  return -b - Math.sqrt(disc);
}

export class Game {
  constructor(canvas, { spec, layout, mode, sound, onChange, onShotEnd }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.spec = spec;
    this.layout = layout;
    this.mode = mode; // 'friend' or 'challenge'
    this.sound = sound;
    this.onChange = onChange || (() => {});
    this.onShotEnd = onShotEnd || (() => {});
    this.reset(false);
    canvas.style.touchAction = 'none';
    this.h = {
      down: (e) => this.onDown(e),
      move: (e) => this.onMove(e),
      up: (e) => this.onUp(e),
    };
    canvas.addEventListener('pointerdown', this.h.down);
    canvas.addEventListener('pointermove', this.h.move);
    canvas.addEventListener('pointerup', this.h.up);
    canvas.addEventListener('pointercancel', this.h.up);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.h.down);
    c.removeEventListener('pointermove', this.h.move);
    c.removeEventListener('pointerup', this.h.up);
    c.removeEventListener('pointercancel', this.h.up);
  }

  reset(notify = true) {
    this.pieces = this.layout.pieces.map((p) => ({ ...p, shake: 0 }));
    this.player = 0;
    this.shotsTaken = 0;
    this.phase = 'ready'; // ready | moving | over
    this.drag = null;
    this.aim = null;
    this.shot = null;
    this.lastStop = null;
    this.placeStriker(0);
    if (notify) this.onChange();
  }

  // ---- geometry -----------------------------------------------------------

  placeStriker(x) {
    const xm = this.spec.striker_x_max;
    this.striker = {
      x: Math.max(-xm, Math.min(xm, x)),
      y: this.player === 0 ? this.spec.striker_y : -this.spec.striker_y,
    };
  }

  // The striker may not be placed on top of a coin.
  strikerOverlaps() {
    const R = this.spec.striker_d / 2 + this.spec.coin_d / 2;
    return this.pieces.some((p) => Math.hypot(p.x - this.striker.x, p.y - this.striker.y) < R - 1e-6);
  }

  // Where a straight preview shot from the striker along (ux, uy) first
  // touches something, and what it touches.
  firstContact(ux, uy) {
    const sp = this.spec;
    const { x, y } = this.striker;
    const rs = sp.striker_d / 2;
    const lim = sp.play / 2 - rs;
    let best = { s: Infinity, what: 'none', index: -1 };
    const consider = (s, what, index = -1) => {
      if (s < best.s) best = { s, what, index };
    };
    this.pieces.forEach((p, i) => consider(rayCircle(x, y, ux, uy, p.x, p.y, rs + sp.coin_d / 2), 'piece', i));
    if (ux > 0) consider((lim - x) / ux, 'cushion');
    if (ux < 0) consider((-lim - x) / ux, 'cushion');
    if (uy > 0) consider((lim - y) / uy, 'cushion');
    if (uy < 0) consider((-lim - y) / uy, 'cushion');
    // The striker drops once its centre is over a pocket.
    for (const [qx, qy] of sp.pockets) consider(rayCircle(x, y, ux, uy, qx, qy, sp.pocket_d / 2), 'pocket');
    return best;
  }

  // ---- view -----------------------------------------------------------------

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.cw = w;
    this.ch = h;
    this.view = makeView(this.spec, w / 2, h / 2, Math.min(w, h) * 0.97);
  }

  pos(e) {
    const b = this.canvas.getBoundingClientRect();
    return this.view.toMM(e.clientX - b.left, e.clientY - b.top);
  }

  // ---- input ---------------------------------------------------------------

  onDown(e) {
    if (this.phase !== 'ready' || !this.view) return;
    const p = this.pos(e);
    this.canvas.setPointerCapture(e.pointerId);
    const grab = this.spec.striker_d / 2 + 8;
    if (Math.hypot(p.x - this.striker.x, p.y - this.striker.y) <= grab) {
      this.drag = { id: e.pointerId, mode: 'place', off: p.x - this.striker.x };
      this.sound.pick();
    } else {
      this.drag = { id: e.pointerId, mode: 'aim' };
      this.updateAim(p);
    }
    this.onChange();
  }

  onMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const p = this.pos(e);
    if (d.mode === 'place') {
      this.placeStriker(p.x - d.off);
    } else {
      this.updateAim(p);
    }
    this.onChange();
  }

  updateAim(p) {
    const dx = this.striker.x - p.x;
    const dy = this.striker.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) {
      this.aim = null;
      return;
    }
    this.aim = { ux: dx / len, uy: dy / len, power: Math.min(1, len / MAX_PULL) };
  }

  onUp(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (d.mode === 'aim') {
      const a = this.aim;
      this.aim = null;
      if (a && a.power >= MIN_POWER) {
        if (this.strikerOverlaps()) {
          this.sound.knock();
          this.blocked = performance.now();
        } else {
          this.shoot(a.ux, a.uy, a.power);
        }
      }
    } else {
      this.sound.place();
    }
    this.onChange();
  }

  // ---- the preview shot -------------------------------------------------------

  shoot(ux, uy, power) {
    const v0 = power * PREVIEW_VMAX;
    const sStop = (v0 * v0) / (2 * PREVIEW_DECEL);
    const hit = this.firstContact(ux, uy);
    const sEnd = Math.min(sStop, hit.s);
    // Time to cover sEnd while slowing evenly from v0.
    const tEnd = (v0 - Math.sqrt(Math.max(0, v0 * v0 - 2 * PREVIEW_DECEL * sEnd))) / PREVIEW_DECEL;
    this.shot = {
      x0: this.striker.x,
      y0: this.striker.y,
      ux,
      uy,
      v0,
      sEnd,
      tEnd,
      t0: performance.now(),
      hit: hit.s <= sStop ? hit : { s: sStop, what: 'stop', index: -1 },
    };
    this.phase = 'moving';
    this.shotsTaken++;
    this.sound.tok(700, 0.05, 0.8);
    this.onChange();
  }

  advanceShot(now) {
    const sh = this.shot;
    const t = Math.min((now - sh.t0) / 1000, sh.tEnd);
    const s = sh.v0 * t - (PREVIEW_DECEL * t * t) / 2;
    this.striker.x = sh.x0 + sh.ux * s;
    this.striker.y = sh.y0 + sh.uy * s;
    if (t < sh.tEnd) return;
    // Arrived at the first contact (or stopped short).
    this.striker.x = sh.x0 + sh.ux * sh.sEnd;
    this.striker.y = sh.y0 + sh.uy * sh.sEnd;
    const what = sh.hit.what;
    if (what === 'piece') {
      this.pieces[sh.hit.index].shake = now;
      this.sound.knock();
    } else if (what === 'cushion') {
      this.sound.knock();
    } else if (what === 'pocket') {
      this.sound.miss();
    }
    this.lastStop = { what, x: this.striker.x, y: this.striker.y, moves: [] };
    this.shot = null;
    this.phase = 'settling';
    setTimeout(() => this.endTurn(), 900);
    this.onChange();
  }

  endTurn() {
    if (this.mode === 'challenge' && this.shotsTaken >= this.layout.shots) {
      this.phase = 'over';
      this.onChange();
      this.onShotEnd({ over: true, stop: this.lastStop });
      return;
    }
    if (this.mode === 'friend') this.player = 1 - this.player;
    this.placeStriker(0);
    // Slide along the line to the nearest free spot if a coin is in the way.
    for (let k = 1; this.strikerOverlaps() && k < 60; k++) {
      this.placeStriker((k % 2 ? 1 : -1) * Math.ceil(k / 2) * 8);
    }
    this.phase = 'ready';
    this.onChange();
    this.onShotEnd({ over: false, stop: this.lastStop });
  }

  // ---- drawing -------------------------------------------------------------------

  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.view) return;
    if (this.phase === 'moving' && this.shot) this.advanceShot(now);
    this.draw(now);
  }

  draw(now) {
    const c = this.ctx;
    const v = this.view;
    const sp = this.spec;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.cw, this.ch);
    drawBoard(c, sp, v);

    // The active base line glows.
    if (this.phase === 'ready') {
      const y = this.player === 0 ? sp.striker_y : -sp.striker_y;
      c.save();
      c.strokeStyle = 'rgba(255,200,60,0.55)';
      c.lineWidth = sp.base_gap * v.s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(v.x(-sp.striker_x_max), v.y(y));
      c.lineTo(v.x(sp.striker_x_max), v.y(y));
      c.stroke();
      c.restore();
    }

    for (const p of this.pieces) {
      let dx = 0;
      if (p.shake && now - p.shake < 400) {
        dx = Math.sin((now - p.shake) / 25) * 3 * (1 - (now - p.shake) / 400);
      }
      drawPiece(c, sp, v, p.kind, p.x, p.y, { dx });
    }

    // Aim: a pull band behind the striker and an arrow in front of it.
    if (this.aim && this.drag && this.drag.mode === 'aim') {
      const { ux, uy, power } = this.aim;
      const { x, y } = this.striker;
      const pull = power * MAX_PULL;
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(60,30,10,0.45)';
      c.lineWidth = 5 * v.s;
      c.setLineDash([8, 7]);
      c.beginPath();
      c.moveTo(v.x(x), v.y(y));
      c.lineTo(v.x(x - ux * pull), v.y(y - uy * pull));
      c.stroke();
      c.setLineDash([]);
      const len = 60 + power * 200;
      const hue = 120 - power * 120;
      c.strokeStyle = `hsl(${hue}, 80%, 42%)`;
      c.fillStyle = c.strokeStyle;
      c.lineWidth = 7 * v.s;
      const tx = x + ux * len;
      const ty = y + uy * len;
      c.beginPath();
      c.moveTo(v.x(x + ux * 26), v.y(y + uy * 26));
      c.lineTo(v.x(tx), v.y(ty));
      c.stroke();
      const a = Math.atan2(uy, ux);
      const hl = 22 * v.s;
      c.beginPath();
      c.moveTo(v.x(tx + ux * 10), v.y(ty + uy * 10));
      c.lineTo(v.x(tx) - hl * Math.cos(a - 0.5), v.y(ty) - hl * Math.sin(a - 0.5));
      c.lineTo(v.x(tx) - hl * Math.cos(a + 0.5), v.y(ty) - hl * Math.sin(a + 0.5));
      c.closePath();
      c.fill();
      c.restore();
    }

    const invalid = this.phase === 'ready' && this.strikerOverlaps();
    let dx = 0;
    if (this.blocked && now - this.blocked < 400) dx = Math.sin((now - this.blocked) / 25) * 4;
    const alpha = this.lastStop && this.lastStop.what === 'pocket' && this.phase === 'settling' ? 0.35 : 1;
    drawPiece(c, sp, v, 'striker', this.striker.x, this.striker.y, { invalid, dx, alpha });
  }
}
