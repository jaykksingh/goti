// Screens and routing: home, challenges, play, how to play, settings.

import { Game } from './play.js';
import { drawThumb, drawPiece, makeView } from './board.js';
import { Sound } from './sound.js';
import { t, title, getLang, setLang } from './i18n.js';

const app = document.getElementById('app');
const sound = new Sound();
let game = null;
let spec = null;
let summaries = null;

const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  restart: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  aim: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>',
};

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

async function load() {
  if (!spec) spec = await getJSON('/api/board');
  if (!summaries) summaries = await getJSON('/api/layouts');
}

const iconButton = (act, icon, label) =>
  `<button class="icon-btn" data-act="${act}" aria-label="${label}" title="${label}">${ICON[icon]}</button>`;

const bar = (left, middle, right) => `<header class="bar">${left}<h2>${middle}</h2>${right}</header>`;

// ---- screens ------------------------------------------------------------------

async function home() {
  await load();
  app.innerHTML = `
    <main class="home">
      <div class="home-top"><span class="tag">${t('sample')}</span>${iconButton('settings', 'gear', t('settings'))}</div>
      <div class="hero">
        <canvas class="hero-board"></canvas>
        <div class="hero-text">
          <h1>${t('name')}</h1>
          <p class="tagline">${t('tagline')}</p>
          <nav class="menu">
            <a class="menu-item primary" href="#/play/start">${t('friend')}<small>${t('friendHelp')}</small></a>
            <button class="menu-item" disabled>${t('computer')}<small>${t('computerHelp')}</small><em>${t('soon')}</em></button>
            <a class="menu-item" href="#/challenges">${t('challenges')}<small>${t('challengesHelp')}</small></a>
            <a class="menu-item" href="#/howto">${t('howto')}<small>${t('howtoHelp')}</small></a>
          </nav>
        </div>
      </div>
    </main>`;
  const start = await getJSON('/api/layouts/start');
  drawThumb(app.querySelector('.hero-board'), spec, start);
}

async function challenges() {
  await load();
  const list = summaries.filter((s) => s.kind === 'challenge');
  app.innerHTML = `
    <main class="list">
      ${bar(iconButton('home', 'back', t('back')), t('challenges'), iconButton('settings', 'gear', t('settings')))}
      <div class="grid">
        ${list
          .map(
            (s) => `<a class="card" href="#/play/${s.id}">
              <canvas data-id="${s.id}"></canvas>
              <strong>${title(s)}</strong>
              <span class="meta">${t('level')} ${s.level} · ${t('goal_' + s.goal)} · ${t('shots', s.shots)}</span></a>`,
          )
          .join('')}
      </div>
    </main>`;
  for (const cv of app.querySelectorAll('canvas[data-id]')) {
    getJSON(`/api/layouts/${cv.dataset.id}`).then((l) => drawThumb(cv, spec, l));
  }
}

function count(pieces, kind) {
  return pieces.filter((p) => p.kind === kind).length;
}

async function play(id) {
  await load();
  const layout = await getJSON(`/api/layouts/${encodeURIComponent(id)}`);
  const mode = layout.kind === 'start' ? 'friend' : 'challenge';
  app.innerHTML = `
    <main class="play">
      ${bar(
        iconButton(mode === 'friend' ? 'home' : 'challenges', 'back', t('back')),
        mode === 'friend' ? t('friend') : title(layout),
        `<div class="bar-right">${iconButton('restart', 'restart', t('restart'))}</div>`,
      )}
      <div class="table">
        <div class="stage"><canvas id="board"></canvas><div class="toast" hidden></div></div>
        <aside class="panel"></aside>
      </div>
      <div class="over" hidden></div>
    </main>`;
  const panel = app.querySelector('.panel');
  const toast = app.querySelector('.toast');
  let toastTimer = 0;
  const showToast = (text, ms = 2600) => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), ms);
  };
  const renderPanel = () => {
    const g = game;
    const coins = (kind) => `<span class="mini" data-kind="${kind}"></span>`;
    const players =
      mode === 'friend'
        ? [0, 1]
            .map(
              (i) => `<div class="player ${g.player === i ? 'active' : ''}" data-player="${i}">
                <div class="who">${coins(i === 0 ? 'white' : 'black')}<b>${t('player', i + 1)}</b><span>${t(i === 0 ? 'white' : 'black')}</span></div>
                <div class="score">0</div>
                <div class="pocket-row">${t('pocketed')}: 0 / 9</div>
                ${g.player === i && g.phase === 'ready' ? `<div class="turn">${t('turn')}</div>` : ''}
              </div>`,
            )
            .join('')
        : `<div class="goal">
            <div class="goal-title">${t('goal_' + layout.goal)}</div>
            <div class="shots-left">${t('shotsLeft', Math.max(0, layout.shots - g.shotsTaken))}</div>
          </div>`;
    panel.innerHTML = `
      ${players}
      <div class="onboard">
        <div>${coins('white')} ${t('white')}: ${count(g.pieces, 'white')} ${t('onBoard')}</div>
        <div>${coins('black')} ${t('black')}: ${count(g.pieces, 'black')} ${t('onBoard')}</div>
        <div>${coins('queen')} ${t('queen')}: ${count(g.pieces, 'queen')} ${t('onBoard')}</div>
      </div>
      <button class="tool" disabled title="${t('soon')}">${ICON.aim}<span>${t('aimGuide')}</span><em>${t('soon')}</em></button>
      <p class="help">${t('help')}</p>
      <p class="note">${t('preview')}</p>`;
    for (const m of panel.querySelectorAll('.mini')) drawMini(m);
  };
  game = new Game(app.querySelector('#board'), {
    spec,
    layout,
    mode,
    sound,
    onChange: () => {
      renderPanel();
      if (game.blocked && performance.now() - game.blocked < 100) showToast(t('blocked'));
    },
    onShotEnd: ({ over, stop }) => {
      if (stop) showToast(t('stop_' + stop.what));
      if (over) {
        const box = app.querySelector('.over');
        box.innerHTML = `<div class="over-card">
          <h2>${t('outOfShots')}</h2>
          <p>${t('outOfShotsHelp')}</p>
          <div class="actions">
            <button class="btn primary" data-act="restart">${t('tryAgain')}</button>
            <a class="btn" href="#/challenges">${t('challenges')}</a>
          </div></div>`;
        box.hidden = false;
      }
    },
  });
  renderPanel();
}

// A coin icon drawn in place of an emoji.
function drawMini(el) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 44;
  cv.style.width = cv.style.height = '22px';
  el.replaceChildren(cv);
  const c = cv.getContext('2d');
  c.scale(2, 2);
  const v = makeView(spec, 11, 11, 22 * ((spec.play + 2 * spec.frame) / spec.coin_d) * 0.9);
  drawPiece(c, spec, v, el.dataset.kind, 0, 0);
}

async function howto() {
  await load();
  app.innerHTML = `
    <main class="list howto">
      ${bar(iconButton('home', 'back', t('back')), t('howto'), iconButton('settings', 'gear', t('settings')))}
      <ol class="rules">
        ${t('rules')
          .map(([h, p], i) => `<li><span class="num">${i + 1}</span><div><b>${h}</b><p>${p}</p></div></li>`)
          .join('')}
      </ol>
    </main>`;
}

function settings() {
  const dlg = document.createElement('dialog');
  dlg.className = 'settings';
  dlg.innerHTML = `
    <h2>${t('settings')}</h2>
    <label class="row"><span>${t('sound')}</span><input type="checkbox" name="sound" ${sound.on ? 'checked' : ''}></label>
    <label class="row"><span>${t('language')}</span>
      <select name="lang"><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
    <div class="row end"><button class="btn primary" data-x="close">${t('close')}</button></div>`;
  document.body.append(dlg);
  dlg.querySelector('select').value = getLang();
  dlg.addEventListener('change', (e) => {
    if (e.target.name === 'sound') sound.setOn(e.target.checked);
    if (e.target.name === 'lang') {
      setLang(e.target.value);
      route();
    }
  });
  dlg.addEventListener('click', (e) => {
    if (e.target.dataset.x === 'close' || e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

// ---- routing ---------------------------------------------------------------------

async function route() {
  if (game) {
    game.destroy();
    game = null;
  }
  const parts = (location.hash.slice(1) || '/').split('?')[0].split('/').filter(Boolean);
  try {
    if (parts[0] === 'challenges') await challenges();
    else if (parts[0] === 'howto') await howto();
    else if (parts[0] === 'play' && parts[1]) await play(parts[1]);
    else await home();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<main class="error"><p>${t('noServer')}</p></main>`;
  }
}

app.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.act;
  if (act === 'settings') settings();
  else if (act === 'home') location.hash = '#/';
  else if (act === 'challenges') location.hash = '#/challenges';
  else if (act === 'restart' && game) {
    game.reset();
    app.querySelector('.over').hidden = true;
  }
});

// Read-only handle for automated UI checks (tools/ui-check.mjs).
window.goti = { get game() { return game; } };

window.addEventListener('hashchange', route);
route();
