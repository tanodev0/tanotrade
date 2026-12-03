'use strict';
// ---------- boot, game loop, persistence ----------
const SAVE_KEY = 'tano.trade.save.v1';
let state = null;
let lastSave = 0;

// compact save: localStorage holds ~5 MB, and candle history is most of the state.
// coins you trade, launched or watch keep their full history; others keep a recent window.
const r5 = x => (typeof x === 'number' && !Number.isInteger(x) ? +x.toPrecision(5) : x);
const candles = (arr, n) => arr.slice(-n).map(c => c.map(r5));
const slimTok = (st, t, level) => {
  const mine = T.playerInvolved(st, t) || st.player.watch.includes(t.id);
  const dead = t.status === 'dead';
  const n5 = mine ? 720 : dead ? 12 : [120, 60, 24][level];
  const n60 = mine ? 1440 : dead ? 60 : [360, 180, 90][level];
  return { ...t, c5: candles(t.c5, n5), c60: candles(t.c60, n60),
    trades: t.trades.slice(mine ? -80 : [-30, -15, -8][level]).map(x => ({ ...x, sol: r5(x.sol), a: Math.round(x.a), mc: r5(x.mc) })),
    feed: t.feed.slice(mine ? -60 : [-20, -10, -5][level]) };
};
const serialize = (st, level = 0) => {
  const tokens = {};
  for (const id of st.order) tokens[id] = slimTok(st, st.tokens[id], level);
  return JSON.stringify({ ...st, tokens }, (k, v) => (k === 'npcIndex' || k === 'viewing' || k[0] === '_' ? undefined : v));
};

T.save = () => {
  if (!state) return;
  for (let level = 0; level < 3; level++) {
    try { localStorage.setItem(SAVE_KEY, serialize(state, level)); lastSave = Date.now(); return; }
    catch (e) { /* too big: try a slimmer save */ }
  }
  lastSave = Date.now();
  T.toast('Could not save locally (storage full?). Export your save from Settings.', 'bad');
};

const load = () => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const st = JSON.parse(raw);
    if (!st || st.v !== 1 || !st.player || !st.tokens) return null;
    return st;
  } catch (e) { return null; }
};

T.exportSave = () => {
  const blob = new Blob([serialize(state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tano-trade-${T.clock(state.time).replace(/[^0-9a-z]+/gi, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  T.toast('Save exported.', 'good');
};

T.importSave = file => {
  const r = new FileReader();
  r.onload = () => {
    try {
      const st = JSON.parse(r.result);
      if (!st || st.v !== 1 || !st.player || !st.tokens) throw Error('bad');
      state = st;
      T.initCommunity(state);
      T.bindState(state);
      T.ui.view = 'discover';
      T.save();
      T.renderShell();
      T.toast('Save imported.', 'good');
    } catch (e) { T.toast('That file is not a valid tano.trade save.', 'bad'); }
  };
  r.readAsText(file);
};

const boot = (msg) => {
  document.getElementById('app').innerHTML = `<div class="boot"><span class="logo big">t</span><h2>${msg}</h2><p class="dim">Spawning traders, launching coins, warming up the curve…</p><div class="loader"></div></div>`;
};

T.newRun = () => {
  boot('Opening a fresh market');
  setTimeout(() => {
    state = T.newState();
    T.bindState(state);
    T.ui.view = 'discover';
    T.save();
    T.renderShell();
    T.modal(T.helpHTML());
  }, 50);
};

const tick = () => {
  if (!state) return;
  if (!state.paused) {
    const t0 = performance.now();
    for (let i = 0; i < state.speed; i++) {
      T.step(state, 0.25);
      if (performance.now() - t0 > 180) break; // stay responsive on slow machines
    }
  }
  try { T.update(); } catch (e) { console.error(e); }
  if (Date.now() - lastSave > 10000) T.save();
};

window.addEventListener('DOMContentLoaded', () => {
  T.bindEvents();
  const st = load();
  if (st) {
    state = st;
    T.initCommunity(state);
    T.bindState(state);
    T.renderShell();
    T.toast('Welcome back. Your run continues where you left it.', 'good');
  } else {
    T.newRun();
  }
  setInterval(tick, 250);
});
window.addEventListener('beforeunload', () => T.save());
document.addEventListener('visibilitychange', () => { if (document.hidden) T.save(); });
