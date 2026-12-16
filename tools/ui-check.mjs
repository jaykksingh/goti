// Drives the real game in headless Chrome with real pointer events, through
// the Chrome DevTools Protocol, and checks what happens. No npm packages:
// Node 22 or later (built-in WebSocket) and a local Chrome or Chromium.
//
//   cargo run --release --bin goti -- serve --port 8091 &
//   node tools/ui-check.mjs [--port 8091] [--chrome PATH] [--shots DIR]
//
// It checks placing the striker on the base line, aiming and power, the
// preview shot stopping exactly at its first contact (coin, cushion or
// pocket), turns passing between players, challenge shot limits, a tiny pull
// cancelling, restart, and the Hindi screens. With --shots it also saves
// screenshots of each screen.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const PORT = opt('--port', '8091');
const SHOTS = opt('--shots', null);
const CHROME =
  opt('--chrome', null) ||
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find((p) => existsSync(p));
if (!CHROME) {
  console.error('No Chrome found; pass --chrome PATH');
  process.exit(2);
}
const BASE = `http://127.0.0.1:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'goti-ui-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--remote-debugging-port=9334',
  `--user-data-dir=${profile}`,
  '--window-size=1280,820',
  'about:blank',
], { stdio: 'ignore' });

let ws;
let nextId = 1;
const pending = new Map();

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9334/json/list')).json();
      const page = list.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => {
          ws.onopen = res;
          ws.onerror = rej;
        });
        ws.onmessage = (m) => {
          const msg = JSON.parse(m.data);
          if (msg.id && pending.has(msg.id)) {
            pending.get(msg.id)(msg);
            pending.delete(msg.id);
          }
        };
        return;
      }
    } catch {
      /* Chrome is still starting */
    }
    await sleep(200);
  }
  throw new Error('could not reach Chrome');
}

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) =>
    pending.set(id, (msg) => (msg.error ? rej(new Error(msg.error.message)) : res(msg.result))),
  );
}

async function js(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`${expr}: ${r.exceptionDetails.text}`);
  return r.result.value;
}

async function open(hash) {
  await send('Page.navigate', { url: BASE + hash });
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    try {
      if (await js('!!(window.goti && window.goti.game && window.goti.game.view)')) break;
    } catch {
      /* page is loading */
    }
  }
  await sleep(500);
}

const mouse = (type, [x, y], buttons = 1) =>
  send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });

async function drag(from, to, steps = 14) {
  await mouse('mousePressed', from);
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    await mouse('mouseMoved', [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]);
    await sleep(8);
  }
  await mouse('mouseReleased', to, 0);
  await sleep(450);
}

async function tap(pt) {
  await mouse('mousePressed', pt);
  await mouse('mouseReleased', pt, 0);
  await sleep(350);
}

// Screen point of a board position in mm.
const pt = (x, y) =>
  js(`(() => { const g = goti.game, b = g.canvas.getBoundingClientRect();
    return [b.left + g.view.x(${x}), b.top + g.view.y(${y})]; })()`);

const st = () =>
  js(`(() => { const g = goti.game; return { x: g.striker.x, y: g.striker.y, player: g.player,
    phase: g.phase, shots: g.shotsTaken, stop: g.lastStop && g.lastStop.what,
    over: !document.querySelector('.over').hidden,
    toast: document.querySelector('.toast').hidden ? '' : document.querySelector('.toast').textContent }; })()`);

const spec = () => js('fetch("/api/board").then((r) => r.json())');

let failures = 0;
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`);
}
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;

async function shot(name) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
}

// Place the striker at x (mm) by dragging it along the line.
async function placeAt(x) {
  const s = await st();
  await drag(await pt(s.x, s.y), await pt(x, s.y));
}

// Pull back from the striker by (dx, dy) mm and let go.
async function pullAndRelease(dx, dy) {
  const s = await st();
  const start = await pt(s.x + dx * 0.3, s.y + dy * 0.3);
  const end = await pt(s.x + dx, s.y + dy);
  await mouse('mousePressed', start);
  for (let i = 1; i <= 10; i++) {
    const k = i / 10;
    await mouse('mouseMoved', [start[0] + (end[0] - start[0]) * k, start[1] + (end[1] - start[1]) * k]);
    await sleep(8);
  }
  await mouse('mouseReleased', end, 0);
}

async function waitPhase(phase, ms = 6000) {
  for (let i = 0; i < ms / 100; i++) {
    if ((await st()).phase === phase) return true;
    await sleep(100);
  }
  return false;
}

async function friendGame(S) {
  await open('#/play/start');
  let s = await st();
  check('player 1 starts on the bottom base line', s.player === 0 && near(s.y, S.striker_y) && near(s.x, 0), JSON.stringify(s));
  await placeAt(400);
  s = await st();
  check('the striker stops at the end of the base line', near(s.x, S.striker_x_max), JSON.stringify(s));
  await placeAt(-400);
  check('and at the other end', near((await st()).x, -S.striker_x_max));
  await placeAt(0);
  check('the striker moves back to the middle', near((await st()).x, 0, 1.5));
  // Make it exact for the contact check.
  await js('goti.game.placeStriker(0)');

  // A tiny pull does nothing.
  await pullAndRelease(0, 8);
  await sleep(300);
  check('a tiny pull does not shoot', (await st()).shots === 0);

  await shot('play-aim-before');
  // Pull straight down: the striker goes straight up into the rosette, whose
  // lowest coin sits at (0, 2 * coin_d).
  const s0 = await st();
  const startPt = await pt(s0.x, s0.y + 60);
  const endPt = await pt(s0.x, s0.y + 200);
  await mouse('mousePressed', startPt);
  for (let i = 1; i <= 10; i++) {
    await mouse('mouseMoved', [startPt[0], startPt[1] + ((endPt[1] - startPt[1]) * i) / 10]);
    await sleep(8);
  }
  await shot('play-aiming');
  await mouse('mouseReleased', endPt, 0);
  await waitPhase('settling');
  s = await st();
  const expectY = 2 * S.coin_d + S.coin_d / 2 + S.striker_d / 2;
  check('the preview stops exactly at the first coin', s.stop === 'piece' && near(s.x, 0, 0.01) && near(s.y, expectY, 0.01), `${JSON.stringify(s)} want y=${expectY}`);
  check('the shot is counted', s.shots === 1);
  await shot('play-contact');
  await waitPhase('ready');
  s = await st();
  check('the turn passes to player 2 on the top base line', s.player === 1 && near(s.y, -S.striker_y) && near(s.x, 0), JSON.stringify(s));

  // Player 2 shoots right into the cushion.
  await pullAndRelease(-180, 0);
  await waitPhase('settling');
  s = await st();
  check('a shot along the line stops at the cushion', s.stop === 'cushion' && near(s.x, S.play / 2 - S.striker_d / 2, 0.01) && near(s.y, -S.striker_y, 0.01), JSON.stringify(s));
  await waitPhase('ready');
  check('the turn comes back to player 1', (await st()).player === 0);

  // Into the bottom-left pocket from the left end of the line.
  await js(`goti.game.placeStriker(-${S.striker_x_max})`);
  const [px, py] = S.pockets[2];
  s = await st();
  const dx = px - s.x;
  const dy = py - s.y;
  const len = Math.hypot(dx, dy);
  await pullAndRelease((-dx / len) * 200, (-dy / len) * 200);
  await waitPhase('settling');
  s = await st();
  check('a shot at a pocket drops the striker in it', s.stop === 'pocket' && Math.hypot(s.x - px, s.y - py) <= S.pocket_d / 2 + 0.01, JSON.stringify(s));
  await waitPhase('ready');

  await js(`document.querySelector('[data-act=restart]').click()`);
  await sleep(300);
  s = await st();
  check('restart puts player 1 back with no shots', s.player === 0 && s.shots === 0 && near(s.x, 0));
}

async function challenge(S) {
  await open('#/play/ch-02');
  const n = await js('goti.game.pieces.length');
  check('the challenge loads its coin', n === 1, String(n));
  await js('goti.game.placeStriker(0)');
  await pullAndRelease(0, 200);
  await waitPhase('settling');
  const s = await st();
  check('the striker stops at the challenge coin', s.stop === 'piece' && near(s.y, -200 + S.coin_d / 2 + S.striker_d / 2, 0.01), JSON.stringify(s));
  await sleep(1300);
  const s2 = await st();
  check('after the last shot the challenge is over', s2.phase === 'over' && s2.over, JSON.stringify(s2));
  await shot('challenge-over');
}

async function hindi() {
  await send('Page.navigate', { url: BASE + '#/' });
  await sleep(900);
  await shot('home');
  await js(`(() => {
    document.querySelector('[data-act=settings]').click();
    const sel = document.querySelector('dialog select');
    sel.value = 'hi';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('[data-x=close]').click();
  })()`);
  await sleep(600);
  check('the home screen switches to Hindi', (await js(`document.querySelector('h1').textContent`)) === 'गोटी');
  await open('#/play/start');
  check('the play screen is in Hindi', (await js(`document.querySelector('.player b').textContent`)) === 'खिलाड़ी 1');
  await shot('play-hindi');
  await js(`localStorage.setItem('goti.lang', 'en')`);
  await send('Page.reload');
  await sleep(600);
  for (const [hash, name] of [['#/challenges', 'challenges'], ['#/howto', 'howto']]) {
    await send('Page.navigate', { url: BASE + hash });
    await sleep(900);
    await shot(name);
  }
}

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE });
  await sleep(800);
  const S = await spec();
  await friendGame(S);
  await challenge(S);
  await hindi();
} catch (e) {
  failures++;
  console.error('FAIL', e.message);
} finally {
  ws?.close();
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
console.log(`\n${checks} checks, ${failures} failed`);
process.exit(failures ? 1 : 0);
