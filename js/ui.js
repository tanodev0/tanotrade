'use strict';
// ---------- user interface ----------
const U = T.ui = { view: 'discover', tok: null, dtab: 'trending', ttab: 'trades', tf: '5s', side: 'b', search: '', zoom: 8, hover: null, launchRoute: 'curve', okind: 'tp' };
const $ = (s, r = document) => r.querySelector(s);
const esc = T.esc;
let S = null;
T.bindState = st => { S = st; };

// ---------- small render helpers ----------
const avatar = (tok, size = 36) => `<img class="av" src="${T.tokImg(tok)}" width="${size}" height="${size}" loading="lazy" alt="">`;
const pic = (img, size = 36, cls = '') => `<img class="av ${cls}" src="${T.imgSrc(img)}" width="${size}" height="${size}" loading="lazy" alt="">`;
const mcu = v => T.usd(v * S.solUsd); // market caps are shown in dollars
const chg = x => `<span class="${T.cls(x)}">${T.pct(x)}</span>`;
const solv = (x, cls = '') => `<span class="mono ${cls}">${T.sol(x)}</span>`;
const pnl = x => `<span class="mono ${T.cls(x)}">${x > 0 ? '+' : ''}${T.sol(x)}</span>`;
const ago = t => T.dur(S.time - t);
const flags = tok => {
  let f = '';
  if (tok.creator === 'you') f += '<span class="tag you">YOURS</span>';
  if (tok.lpPulled) f += '<span class="tag bad" title="Liquidity pulled">LP PULLED</span>';
  else if (tok.frozen) f += '<span class="tag bad" title="Transfers frozen">FROZEN</span>';
  else if (tok.devSold) f += '<span class="tag warn" title="The creator sold">DEV SOLD</span>';
  if (tok.status === 'dead') f += '<span class="tag dim">INACTIVE</span>';
  if (tok.narrative === S.hotNarr) f += '<span class="tag hot" title="Hot narrative">🔥</span>';
  return f;
};
const stageCell = tok => tok.stage === 'curve'
  ? `<div class="prog" title="Bonding curve ${Math.round(T.curveProgress(tok) * 100)}%"><i style="width:${(T.curveProgress(tok) * 100).toFixed(1)}%"></i></div><small class="dim">${Math.round(T.curveProgress(tok) * 100)}%</small>`
  : `<span class="tag ${tok.route === 'custom' ? 'cust' : 'pool'}">${tok.route === 'custom' ? 'CUSTOM' : 'POOL'}</span>`;
const walletName = (tok, w) => {
  if (w === 'sys') return '<b class="sys">system</b>';
  if (w === 'you') return `<b class="youc">${esc(S.player.profile.handle)}</b> <span class="tag you">YOU</span>`;
  if (w.startsWith('k:')) { const k = S.kols.find(x => 'k:' + x.id === w); if (k) return `<b class="kol">${k.h}</b> <span class="tag dim">${T.num(k.f, 0)} followers</span>`; }
  const lbl = T.walletLabel(S, tok, w);
  return `<span class="mono">${T.waddr(w)}</span>${lbl ? ` <span class="tag dim">${lbl}</span>` : ''}`;
};

// live region: only rewrite when html changed and pointer is not held down
let pointerDown = false;
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('pointerup', () => setTimeout(() => { pointerDown = false; }, 0), true);
const live = (id, html) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (pointerDown && el.matches(':hover')) return;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
};
const txt = (id, s, cls) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (el.textContent !== s) el.textContent = s;
  if (cls !== undefined && el.dataset.c !== cls) { el.className = cls; el.dataset.c = cls; }
};

// ---------- shell ----------
T.renderShell = () => {
  $('#app').innerHTML = `
  <aside class="side">
    <div class="brand"><span class="logo">t</span><div><b>tano.trade</b><small>memecoin market sim</small></div></div>
    <nav>
      ${[['discover', '◎', 'Discover'], ['portfolio', '◧', 'Portfolio'], ['launch', '✦', 'Launch a coin'], ['studio', '◈', 'Creator studio'], ['profile', '◉', 'Profile'], ['career', '★', 'Career'], ['settings', '⚙', 'Settings']]
        .map(([v, i, l]) => `<button class="nav" data-act="nav" data-v="${v}" id="nav-${v}"><span>${i}</span>${l}</button>`).join('')}
    </nav>
    <div class="side-foot">
      <div class="lbl">SIMULATION SPEED</div>
      <div class="speeds">${[0, 1, 2, 5, 10, 25].map(v => `<button data-act="speed" data-v="${v}" id="sp-${v}">${v === 0 ? '❚❚' : v + '×'}</button>`).join('')}</div>
      <button class="link" data-act="help">How to play</button>
    </div>
  </aside>
  <div class="main">
    <header class="top">
      <div class="tb"><small>CLOCK</small><b id="tb-clock" class="mono"></b></div>
      <div class="tb"><small>MOOD</small><b id="tb-sent"></b></div>
      <div class="tb"><small>HOT NARRATIVE</small><b id="tb-narr"></b></div>
      <div class="tb"><small>SOL/USD</small><b id="tb-usd" class="mono"></b></div>
      <div class="grow"></div>
      <div class="tb profchip" data-act="nav" data-v="profile"><img id="tb-av" class="av" width="30" height="30" alt=""><div><b id="tb-handle"></b><small id="tb-fol"></small></div></div>
      <div class="tb r"><small>BALANCE</small><b><span id="tb-sol" class="mono"></span> SOL</b></div>
      <div class="tb r"><small>NET WORTH</small><b><span id="tb-nw" class="mono"></span> SOL <span id="tb-pnl"></span></b></div>
    </header>
    <div class="ticker"><div id="ticker-in"></div></div>
    <section id="view"></section>
  </div>
  <div id="trk" class="trk ${localStorage.getItem('tano.trk.min') ? 'min' : ''}">
    <div class="trkh" id="trk-h"><span class="live-dot"></span><b>Tracker</b><span class="dim small" id="trk-n"></span><div class="grow"></div><button data-act="trkmin" title="Minimize">▁</button></div>
    <div class="trkb" id="trk-body"></div>
  </div>`;
  const pos = JSON.parse(localStorage.getItem('tano.trk.pos') || 'null');
  if (pos) Object.assign($('#trk').style, { left: pos[0] + 'px', top: pos[1] + 'px', right: 'auto', bottom: 'auto' });
  dragTracker();
  trkLayout();
  T.render();
};

// ---------- tracker dock (live posts from accounts) ----------
// docked (default): a fixed right column and the page makes room. dragged: floats; double-click the header to dock again.
const trkLayout = () => { const b = $('#trk'); document.body.classList.toggle('trkdock', !b.classList.contains('min') && !localStorage.getItem('tano.trk.pos')); };
function dragTracker() {
  const box = $('#trk'), h = $('#trk-h');
  let sx, sy, ox, oy, on = false;
  h.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    on = true; const r = box.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; h.setPointerCapture(e.pointerId);
  });
  h.addEventListener('pointermove', e => {
    if (!on) return;
    const x = T.clamp(ox + e.clientX - sx, 0, innerWidth - 120), y = T.clamp(oy + e.clientY - sy, 0, innerHeight - 40);
    Object.assign(box.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
  });
  h.addEventListener('pointerup', () => { if (!on) return; on = false; const r = box.getBoundingClientRect(); if (Math.abs(r.left - ox) + Math.abs(r.top - oy) > 4) localStorage.setItem('tano.trk.pos', JSON.stringify([r.left, r.top])); trkLayout(); });
  h.addEventListener('dblclick', () => { localStorage.removeItem('tano.trk.pos'); box.style.cssText = ''; trkLayout(); });
}
const twCard = tw => {
  const a = T.accOf(tw);
  const toks = (tw.tok ? [tw.tok] : tw.toks).map(id => S.tokens[id]).filter(Boolean);
  const chips = toks.sort((x, y) => T.mcap(y) - T.mcap(x)).slice(0, 5).map(t => `<span class="twchip ${t.status === 'dead' ? 'dead' : ''}" data-act="open" data-id="${t.id}">${avatar(t, 18)}$${esc(t.ticker)} <b class="mono">${mcu(T.mcap(t))}</b></span>`).join('');
  const more = toks.length > 5 ? `<span class="dim small">+${toks.length - 5}</span>` : '';
  return `<div class="tw ${tw.kind} ${tw.s > 0.6 ? 'viral' : ''}">
    ${pic(T.accImg(tw), 34)}
    <div class="twm">
      <div class="twh"><b>${esc(a.n)}</b>${a.v ? '<span class="vf" title="Verified">✔</span>' : ''}<span class="dim">${esc(a.h)} · ${ago(tw.t)}</span>${tw.s > 0.6 ? '<span class="tag hot">VIRAL</span>' : ''}${tw.kind === 'market' ? `<span class="tag ${tw.d > 0 ? 'up' : 'bad'}">${tw.d > 0 ? 'BULLISH' : 'BEARISH'}</span>` : ''}</div>
      <div class="twt">${esc(tw.text)}</div>
      ${tw.kind === 'story' ? `<div class="twc">${chips || '<span class="dim small">no deploys yet…</span>'}${more}<div class="grow"></div><button class="twl-btn" data-act="twlaunch" data-id="${tw.id}" title="Open the launch form pre-filled">✦ Edit</button><button class="twl-btn dep" data-act="twdeploy" data-id="${tw.id}" title="Launch now with ${S.player.settings.deployBuy ?? 0.5} SOL dev buy">⚡ Deploy</button></div>` : chips ? `<div class="twc">${chips}</div>` : ''}
    </div></div>`;
};
const trackerUpdate = () => {
  const tws = (S.tweets || []).slice(-30).reverse();
  txt('trk-n', `${tws.length} posts`);
  if ($('#trk').classList.contains('min')) return;
  live('trk-body', tws.map(twCard).join('') || '<p class="dim small center">Waiting for posts…</p>');
};

T.go = (view, tok) => {
  U.view = view;
  if (tok !== undefined) { U.tok = tok; S.viewing = tok; U.hover = null; }
  if (view !== 'token') S.viewing = null;
  T.render();
  $('#view').scrollTop = 0;
};

T.render = () => {
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('on', b.dataset.v === (U.view === 'token' ? '' : U.view)));
  const v = $('#view');
  if (U.view === 'token' && !S.tokens[U.tok]) U.view = 'discover';
  v.innerHTML = VIEWS[U.view].build();
  v.querySelectorAll('[id]').forEach(el => { el._h = undefined; });
  T.update(true);
};

T.update = force => {
  const p = S.player;
  txt('tb-clock', T.clock(S.time));
  const s = S.sentiment;
  txt('tb-sent', s > 1.3 ? '🤑 Euphoric' : s > 1.08 ? '😀 Greedy' : s > 0.92 ? '😐 Neutral' : s > 0.7 ? '😟 Fearful' : '😱 Panic');
  txt('tb-narr', T.NARRATIVES[S.hotNarr].label + ' · ' + T.dur(S.narrUntil - S.time));
  txt('tb-sol', T.sol(p.sol));
  txt('tb-usd', '$' + S.solUsd.toFixed(2));
  const pr = p.profile, av = document.getElementById('tb-av');
  if (av && av.dataset.src !== pr.img) { av.src = T.imgSrc(pr.img); av.dataset.src = pr.img; }
  txt('tb-handle', pr.handle);
  txt('tb-fol', `${T.num(pr.followers, 0)} followers · rep ${Math.round(p.rep)}`);
  const nw = T.netWorth(S);
  txt('tb-nw', T.sol(nw));
  txt('tb-pnl', T.pct(nw / p.startNW - 1), T.cls(nw / p.startNW - 1));
  document.querySelectorAll('.speeds button').forEach(b => b.classList.toggle('on', S.paused ? b.dataset.v === '0' : +b.dataset.v === S.speed));
  const news = S.news.slice(-8).reverse().map(n => `<span class="nk ${n.kind}" data-act="open" data-id="${n.tok || ''}">${esc(n.text)} <i>${ago(n.t)} ago</i></span>`).join('');
  live('ticker-in', news);
  trackerUpdate();
  VIEWS[U.view].update(force);
};

// ---------- toast + modal ----------
T.toast = (msg, kind = 'info') => {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 5) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 4200);
};
T.modal = html => {
  const m = $('#modal');
  if (!html) { m.classList.remove('on'); m.innerHTML = ''; return; }
  m.innerHTML = `<div class="mbox">${html}</div>`;
  m.classList.add('on');
};
const tryDo = (fn, ok) => {
  try { const r = fn(); if (ok) T.toast(typeof ok === 'function' ? ok(r) : ok, 'good'); T.update(true); return true; }
  catch (e) { T.toast(e.message, 'bad'); return false; }
};

// ---------- token list ----------
const TABS = [
  ['trending', 'Trending'], ['new', 'New pairs'], ['near', 'Near graduation'], ['grad', 'Graduated'],
  ['gainers', 'Top gainers'], ['losers', 'Top losers'], ['volume', 'Most traded'], ['watch', '★ Watchlist'], ['inactive', 'Inactive'],
];
const listTokens = () => {
  let toks = S.order.map(id => S.tokens[id]);
  const q = U.search.trim().toLowerCase();
  if (q) toks = toks.filter(t => t.name.toLowerCase().includes(q) || t.ticker.toLowerCase().includes(q));
  const liveT = toks.filter(t => t.status === 'live');
  const by = (arr, f) => arr.map(t => [t, f(t)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  switch (U.dtab) {
    case 'trending': return by(liveT, t => t.hype * (1 + Math.min(2, T.volWin(t, 300) / 20)));
    case 'new': return by(liveT, t => t.created);
    case 'near': return by(liveT.filter(t => t.stage === 'curve' && T.curveProgress(t) > 0.25), t => T.curveProgress(t));
    case 'grad': return by(toks.filter(t => t.gradAt), t => T.mcap(t));
    case 'gainers': return by(liveT, t => T.change(t, 300)).filter(t => T.change(t, 300) > 0);
    case 'losers': return by(liveT, t => -T.change(t, 300)).filter(t => T.change(t, 300) < 0);
    case 'volume': return by(liveT, t => T.volWin(t, 300));
    case 'watch': return toks.filter(t => S.player.watch.includes(t.id));
    case 'inactive': return by(toks.filter(t => t.status === 'dead'), t => t.deadAt);
  }
  return liveT;
};
const tokenRows = toks => toks.length ? toks.slice(0, 60).map(t => {
  const mc = T.mcap(t);
  const w = S.player.watch.includes(t.id);
  const mine = S.player.pos[t.id];
  return `<tr data-act="open" data-id="${t.id}" class="${t.status === 'dead' ? 'deadrow' : ''}">
    <td><button class="star ${w ? 'on' : ''}" data-act="watch" data-id="${t.id}" title="Watchlist">${w ? '★' : '☆'}</button></td>
    <td><div class="tk">${avatar(t)}<div><b>${esc(t.name)}</b> ${flags(t)}<br><small class="dim">$${esc(t.ticker)} · ${T.NARRATIVES[t.narrative].label}${mine ? ' · <span class="youc">holding</span>' : ''}</small></div></div></td>
    <td class="dim mono">${ago(t.created)}</td>
    <td class="mono"><b>${mcu(mc)}</b></td>
    <td class="mono">${chg(T.change(t, 300))}</td>
    <td class="mono">${chg(T.change(t, 3600))}</td>
    <td class="mono">${T.sol(T.volWin(t, 300))}</td>
    <td class="mono">${T.holderCount(t)}</td>
    <td class="mono">${T.sol(T.liquidity(t))}</td>
    <td>${stageCell(t)}</td>
    <td>${T.spark(t)}</td>
  </tr>`;
}).join('') : `<tr><td colspan="11" class="empty">${U.dtab === 'watch' ? 'Star a token to add it to your watchlist.' : 'Nothing here right now. The market moves fast — check back soon.'}</td></tr>`;

// ---------- views ----------
const VIEWS = {};

// ---------- pulse: three live columns (new / final stretch / migrated) ----------
const pctOf = a => a / T.CFG.SUPPLY * 100;
const holdStats = t => {
  const list = T.holderList(t);
  let top10 = 0, snip = 0, bund = 0;
  for (let i = 0; i < list.length; i++) {
    const [w, a] = list[i];
    if (i < 10) top10 += a;
    if (t.early[w] && !w.startsWith('d:')) snip += a;
    if (w.startsWith('b:')) bund += a;
  }
  return { top10: pctOf(top10), dev: pctOf(t.h[t.creator] || 0), snip: pctOf(snip), bund: pctOf(bund), n: list.length };
};
const chip = (icon, v, bad, title) => `<span class="pc ${v >= bad ? 'bad' : v >= bad / 2 ? 'warn' : 'ok'}" title="${title}">${icon} ${v < 0.05 ? 0 : v < 10 ? v.toFixed(1) : Math.round(v)}%</span>`;
const pulseCard = t => {
  const mc = T.mcap(t), hs = holdStats(t), age = S.time - t.created;
  const prog = T.curveProgress(t);
  const mine = S.player.pos[t.id];
  const amt = S.player.settings.pulseAmt || 0.5;
  const tw = t.tw && (S.tweets || []).find(x => x.id === t.tw);
  return `<div class="pcard ${t.devSold ? 'rugd' : ''} ${mine ? 'held' : ''}" data-act="open" data-id="${t.id}">
    <div class="pimg" style="--p:${(prog * 100).toFixed(0)}%">${avatar(t, 58)}<span class="pst ${t.stage}">${t.stage === 'curve' ? 'pump' : 'pool'}</span></div>
    <div class="pmid">
      <div class="pname"><b>${esc(t.ticker)}</b><span class="dim">${esc(t.name)}</span>${t.narrative === S.hotNarr ? '<span class="hotd" title="Hot narrative">🔥</span>' : ''}</div>
      <div class="pline"><span class="${age < 60 ? 'agen' : 'dim'}">${T.dur(age)}</span>
        <span title="Holders">👥 ${hs.n}</span><span title="Trades">TX ${t.buys + t.sells}</span>
        ${t.stage === 'curve' ? `<span class="dim" title="Bonding curve">${Math.round(prog * 100)}%</span>` : ''}
        ${tw ? `<span class="twl" title="${esc(tw.text)}">📡 ${esc(T.accOf(tw).h)}</span>` : ''}
        ${t.kdev ? (k => k ? `<span class="tag kdev" title="Launched by a known account">👑 ${esc(k.h)} · rep ${Math.round(k.rep ?? 50)}</span>` : '')(S.kols.find(x => x.id === t.kdev)) : ''}
        ${t.cto ? '<span class="tag">CTO</span>' : ''}${t.devSold ? '<span class="tag warn">DEV SOLD</span>' : ''}${t.creator === 'you' ? '<span class="tag you">YOURS</span>' : ''}</div>
      <div class="pchips">${chip('👤', hs.top10, 50, 'Top 10 holders')}${chip('🧑‍💻', hs.dev, 10, 'Dev holdings')}${chip('🎯', hs.snip, 20, 'Snipers / early buyers')}${chip('📦', hs.bund, 10, 'Bundled wallets')}</div>
    </div>
    <div class="pright">
      <div><small>MC</small> <b class="mono">${mcu(mc)}</b></div>
      <div><small>V</small> <span class="mono">${mcu(T.volWin(t, 300))}</span></div>
      <div class="${T.cls(T.change(t, 300))} mono small">${T.pct(T.change(t, 300))}</div>
      <button class="pqb" data-act="pqb" data-id="${t.id}" title="Quick buy">⚡ ${amt}</button>
    </div>
  </div>`;
};
const pulseLists = () => {
  let toks = S.order.map(id => S.tokens[id]).filter(t => t.status === 'live');
  const q = U.search.trim().toLowerCase();
  if (q) toks = toks.filter(t => t.name.toLowerCase().includes(q) || t.ticker.toLowerCase().includes(q));
  const neu = toks.filter(t => t.stage === 'curve' && T.curveProgress(t) < 0.4).sort((a, b) => b.created - a.created);
  const fin = toks.filter(t => t.stage === 'curve' && T.curveProgress(t) >= 0.4).sort((a, b) => T.curveProgress(b) - T.curveProgress(a));
  const mig = toks.filter(t => t.stage === 'pool').sort((a, b) => (b.gradAt || b.created) - (a.gradAt || a.created));
  return [neu, fin, mig];
};

VIEWS.discover = {
  build: () => (U.dmode || 'pulse') === 'pulse' ? `
  <div class="pulsebar">
    <h2>Pulse</h2>
    <div class="tabs sm"><button data-act="dmode" data-v="pulse" class="on">Pulse</button><button data-act="dmode" data-v="list">List</button></div>
    <div class="grow"></div>
    <input id="search" placeholder="Search name or ticker" value="${esc(U.search)}">
    <label class="pamt">⚡ Quick buy <input id="pulse-amt" type="number" step="0.1" min="0.01" value="${S.player.settings.pulseAmt || 0.5}"> SOL</label>
    <label class="pamt" title="Dev buy used by ⚡ Deploy in the tracker">✦ Deploy buy <input id="deploy-amt" type="number" step="0.1" min="0" value="${S.player.settings.deployBuy ?? 0.5}"> SOL</label>
  </div>
  <div class="pulse">
    ${[['New Pairs', 'p-new'], ['Final Stretch', 'p-fin'], ['Migrated', 'p-mig']].map(([h, id]) => `<div class="pcol"><div class="pcolh"><b>${h}</b><span class="dim" id="${id}-n"></span></div><div class="pbody" id="${id}"></div></div>`).join('')}
  </div>` : `
  <div class="pulsebar"><h2>Discover</h2><div class="tabs sm"><button data-act="dmode" data-v="pulse">Pulse</button><button data-act="dmode" data-v="list" class="on">List</button></div></div>
  <div class="cards4">
    <div class="card stat"><small>LIVE TOKENS</small><b id="d-live"></b><span class="dim" id="d-launch"></span></div>
    <div class="card stat"><small>GRADUATED (ALL TIME)</small><b id="d-grad"></b><span class="dim">reached the pool stage</span></div>
    <div class="card stat"><small>SIMULATED TRADERS</small><b>${S.npcs.length}</b><span class="dim">snipers, scalpers, holders, whales, bots</span></div>
    <div class="card stat"><small>YOUR NET WORTH</small><b id="d-nw"></b><span id="d-nwp"></span></div>
  </div>
  <div class="disc">
    <div class="card">
      <div class="row wrap">
        <div class="tabs">${TABS.map(([k, l]) => `<button data-act="dtab" data-v="${k}" class="${U.dtab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="grow"></div>
        <input id="search" placeholder="Search name or ticker" value="${esc(U.search)}">
      </div>
      <div class="tablewrap"><table class="list">
        <thead><tr><th></th><th>Token</th><th>Age</th><th>MC</th><th>5m</th><th>1h</th><th>Vol 5m</th><th>Holders</th><th>Liq.</th><th>Stage</th><th></th></tr></thead>
        <tbody id="d-rows"></tbody></table></div>
    </div>
    <div class="feedcol">
      <div class="card feed"><h3>Caller feed</h3><div id="d-calls"></div></div>
      <div class="card feed"><h3>Market wire</h3><div id="d-news"></div></div>
    </div>
  </div>`,
  update: () => {
    if ((U.dmode || 'pulse') === 'pulse') {
      const empty = '<p class="dim small center">Nothing here yet.</p>';
      const lists = pulseLists();
      ['p-new', 'p-fin', 'p-mig'].forEach((id, i) => {
        const l = lists[i];
        txt(id + '-n', String(l.length));
        live(id, l.slice(0, 30).map(pulseCard).join('') || empty);
      });
      return;
    }
    const all = S.order.map(id => S.tokens[id]);
    txt('d-live', String(all.filter(t => t.status === 'live').length));
    txt('d-launch', `next launch in ~${T.dur(Math.max(0, S.nextLaunch - S.time))}`);
    txt('d-grad', String(S.gradCount || 0));
    const nw = T.netWorth(S);
    txt('d-nw', T.sol(nw) + ' SOL');
    txt('d-nwp', T.pct(nw / S.player.startNW - 1) + ' since start', T.cls(nw / S.player.startNW - 1));
    live('d-rows', tokenRows(listTokens()));
    live('d-calls', (S.calls || []).slice(-12).reverse().map(c => { const you = c.k === 'you'; const k = you ? { h: S.player.profile.handle, f: S.player.profile.followers } : S.kols.find(x => x.id === c.k); return `<div class="news callrow" ${S.tokens[c.tok] ? `data-act="open" data-id="${c.tok}"` : ''}>${pic(c.img, 30)}<div><span><b class="${you ? 'youc' : 'kol'}">${k ? k.h : '?'}</b> ${c.side === 'bear' ? 'is bearish on' : 'called'} $${esc(c.tk)} at ${mcu(c.mc)}</span><i>${ago(c.t)} ago · peak <b class="${c.peak / c.mc >= 1.5 ? 'up' : 'dim'}">${(c.peak / c.mc).toFixed(2)}×</b> · ${T.num(k ? k.f : 0, 0)} followers</i></div></div>`; }).join('') || '<p class="dim small">No calls yet.</p>');
    live('d-news', S.news.slice(-25).reverse().map(n => `<div class="news ${n.kind}" ${n.tok ? `data-act="open" data-id="${n.tok}"` : ''}><span>${esc(n.text)}</span><i>${ago(n.t)} ago</i></div>`).join(''));
  },
};

// ---------- token view ----------
const TF = { '5s': ['c5', 1, 5], '15s': ['c5', 3, 5], '1m': ['c60', 1, 60], '5m': ['c60', 5, 60], '15m': ['c60', 15, 60] };
VIEWS.token = {
  build: () => {
    const t = S.tokens[U.tok];
    const mine = t.creator === 'you';
    const ttabs = [['trades', 'Trades'], ['holders', 'Holders'], ['community', 'Community'], ['investigate', 'Investigation'], ['about', 'About']];
    if (mine) ttabs.unshift(['creator', '✦ Creator tools']);
    if (!ttabs.some(x => x[0] === U.ttab)) U.ttab = 'trades';
    return `
    <div class="tokhead card">
      <button class="ghost" data-act="nav" data-v="discover">← Back</button>
      ${avatar(t, 52)}
      <div class="tkname"><h2>${esc(t.name)} <span class="dim">$${esc(t.ticker)}</span></h2>
        <div class="row wrap gap6"><span class="tag">${T.NARRATIVES[t.narrative].label}</span><span id="tk-flags"></span>
        <span class="dim small">by ${mine ? '<b class="youc">you</b>' : t.kdev && S.kols.find(x => x.id === t.kdev) ? `<b class="kol">👑 ${S.kols.find(x => x.id === t.kdev).h}</b>` : `<span class="mono">${T.waddr(t.creator)}</span>`} · <span class="mono" title="Simulated address">${T.short(t.addr)}</span></span></div></div>
      <div class="grow"></div>
      <div class="kv"><small>MARKET CAP</small><b id="tk-mc" class="big mono"></b></div>
      <div class="kv"><small>PRICE</small><b id="tk-px" class="mono"></b></div>
      <div class="kv"><small>5M</small><b id="tk-5m"></b></div>
      <div class="kv"><small>1H</small><b id="tk-1h"></b></div>
      <div class="kv"><small>ATH</small><b id="tk-ath" class="mono"></b></div>
      <button class="star big ${S.player.watch.includes(t.id) ? 'on' : ''}" data-act="watch" data-id="${t.id}" id="tk-star">${S.player.watch.includes(t.id) ? '★' : '☆'}</button>
    </div>
    <div class="tokgrid">
      <div class="col">
        <div class="card chartcard">
          <div class="row"><div class="tabs sm">${Object.keys(TF).map(k => `<button data-act="tf" data-v="${k}" class="${U.tf === k ? 'on' : ''}">${k}</button>`).join('')}</div>
          <div class="grow"></div><span class="dim small">Market cap in USD · scroll to zoom · B/S your trades</span></div>
          <canvas id="chart"></canvas>
        </div>
        <div class="card">
          <div class="tabs">${ttabs.map(([k, l]) => `<button data-act="ttab" data-v="${k}" class="${U.ttab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div id="tt-static">${U.ttab === 'creator' ? creatorStatic(t) : U.ttab === 'community' ? composerHTML(t) : ''}</div>
          <div id="tt-body"></div>
        </div>
      </div>
      <div class="col side-col">
        ${quickTradeHTML(t)}
        <div class="card">
          <h3>Trading tools</h3>
          <div class="seg sm">${[['tp', 'Take profit'], ['sl', 'Stop loss'], ['limit', 'Limit buy']].map(([k, l]) => `<button data-act="okind" data-v="${k}" class="${U.okind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="grid2">
            <div><label class="lbl">${U.okind === 'tp' ? 'Sell when MC ≥' : 'Trigger when MC ≤'}</label><div class="inp"><input id="o-mc" type="number" step="any" placeholder="MC in USD"><span>USD</span></div></div>
            <div><label class="lbl">${U.okind === 'limit' ? 'Buy amount' : 'Sell % of bag'}</label><div class="inp"><input id="o-amt" type="number" step="any" placeholder="${U.okind === 'limit' ? '0.5' : '100'}" value="${U.okind === 'limit' ? '' : '100'}"><span>${U.okind === 'limit' ? 'SOL' : '%'}</span></div></div>
          </div>
          <div class="quick" id="o-quick">${U.okind === 'limit' ? [0.5, 0.75, 0.9].map(m => `<button data-act="omc" data-v="${m}">${Math.round((1 - m) * 100)}% below</button>`).join('') : U.okind === 'tp' ? [1.5, 2, 3, 5].map(m => `<button data-act="omc" data-v="${m}">${m}×</button>`).join('') : [0.8, 0.7, 0.5].map(m => `<button data-act="omc" data-v="${m}">-${Math.round((1 - m) * 100)}%</button>`).join('')}</div>
          <button class="secondary wide" data-act="addorder">Add order</button>
          <div id="orders"></div>
        </div>
        <div class="card" id="curve-card"></div>
      </div>
    </div>`;
  },
  update: force => {
    const t = S.tokens[U.tok];
    if (!t) return T.go('discover');
    const mc = T.mcap(t);
    txt('tk-mc', mcu(mc));
    txt('tk-px', T.price(T.px(t)));
    live('tk-5m', chg(T.change(t, 300)));
    live('tk-1h', chg(T.change(t, 3600)));
    txt('tk-ath', mcu(t.ath));
    live('tk-flags', flags(t));
    drawTokChart(t);
    quickTradeUpdate(t);
    // orders
    const ords = S.player.orders.filter(o => o.tok === t.id);
    live('orders', ords.length ? `<div class="olist">${ords.map(o => `<div class="ord"><span class="tag ${o.kind}">${{ tp: 'TP', sl: 'SL', limit: 'BUY' }[o.kind]}</span>
      <span class="mono">${o.kind === 'tp' ? '≥' : '≤'} ${o.usd ? T.usd(o.mc) : mcu(o.mc)}</span><span class="dim">${o.kind === 'limit' ? T.sol(o.sol) + ' SOL' : Math.round(o.pct * 100) + '%'}</span>
      <button class="x" data-act="cancelorder" data-id="${o.id}">✕</button></div>`).join('')}</div>` : '<p class="dim small">No open orders on this token.</p>');
    // curve card
    if (t.stage === 'curve') {
      const pr = T.curveProgress(t);
      live('curve-card', `<h3>Bonding curve</h3><div class="prog big"><i style="width:${(pr * 100).toFixed(2)}%"></i></div>
        <div class="kvs"><div><span>Progress</span><b class="mono">${(pr * 100).toFixed(1)}%</b></div>
        <div><span>SOL in curve</span><b class="mono">${T.sol(t.realSol)} / ~85</b></div>
        <div><span>Tokens left on curve</span><b class="mono">${T.num(C.CURVE_TOK - t.sold)}</b></div></div>
        <p class="dim small">When all curve tokens sell, liquidity migrates to a pool and the coin graduates.</p>`);
    } else {
      live('curve-card', `<h3>${t.route === 'custom' ? 'Custom pool' : 'Graduated pool'}</h3>
        <div class="kvs"><div><span>Pool SOL</span><b class="mono">${T.sol(t.pSol)}</b></div><div><span>Pool tokens</span><b class="mono">${T.num(t.pTok)}</b></div>
        ${t.gradAt ? `<div><span>Graduated</span><b>${ago(t.gradAt)} ago</b></div>` : ''}
        ${t.perms ? `<div><span>Liquidity</span><b class="${t.perms.lp === 'creator' ? 'down' : 'up'}">${t.perms.lp === 'creator' ? 'Creator controlled' : 'Locked'}</b></div>` : ''}</div>`);
    }
    // tab body
    live('tt-body', TT[U.ttab](t));
    if (U.ttab === 'community') { const pr = S.player.profile, { reach, spam } = T.callReach(S), cd = Math.max(0, 45 - (S.time - pr.lastCall)); txt('cp-reach', `${T.num(pr.followers, 0)} followers · reputation ${Math.round(S.player.rep)} · ~${T.num(reach, 0)} will act on your post${spam ? ' (spam penalty)' : ''}${cd > 0 ? ` · next post in ${Math.ceil(cd)}s` : ''}`); }
    if (U.ttab === 'creator') creatorLive(t);
  },
};

// ---------- quick trade widget ----------
const money = v => S.player.settings.cur === 'usd'
  ? (v < 0 ? '-' : '') + '$' + T.num(Math.abs(v) * S.solUsd, Math.abs(v * S.solUsd) >= 1000 ? 2 : 2)
  : (v < 0 ? '-' : '') + T.sol(Math.abs(v)) + ' SOL';
const feeRow = c => `<span title="Slippage tolerance">⇅ ${Math.round(c.slip * 100)}%</span><span title="Priority fee">⛽ ${c.prio}</span><span title="Bribe / validator tip (MEV protection)">🛡 ${c.bribe}</span>`;
const quickTradeHTML = t => {
  const st = S.player.settings;
  return `<div class="qt">
    <div class="qt-head"><span class="qt-logo">⚡</span><b>Quick Trade</b><div class="grow"></div>
      <span class="qt-bal mono" id="qt-bal"></span><button class="qt-icon" data-act="qtsettings" title="Trade settings">⚙</button></div>
    <div class="qt-sec">
      <div class="qt-lbl buy">BUY</div>
      <div class="qt-amt"><span>Amount</span><input id="qt-buy" type="number" min="0" step="any" placeholder="0.0"><em>SOL</em><button class="qt-go buy" data-act="qtbuy">Buy</button></div>
      <div class="qt-presets">${st.buyPresets.map(v => `<button data-act="qb" data-v="${v}">${v}</button>`).join('')}<button class="qt-edit" data-act="qtsettings" title="Edit presets">✎</button></div>
      <div class="qt-fees" data-act="qtsettings">${feeRow(st.buy)}</div>
      <div class="qt-est" id="qt-best"></div>
    </div>
    <div class="qt-sec">
      <div class="row"><div class="qt-lbl">ORDER</div><div class="grow"></div>
        <div class="qt-cur">${['usd', 'sol'].map(c => `<button data-act="cur" data-v="${c}" class="${st.cur === c ? 'on' : ''}">${c.toUpperCase()}</button>`).join('')}</div></div>
      <div id="qt-order"></div>
    </div>
    <div class="qt-sec">
      <div class="qt-lbl sell">SELL</div>
      <div class="qt-amt"><span>Amount (%)</span><input id="qt-sell" type="number" min="0" max="100" step="any" placeholder="0"><em>%</em><button class="qt-go sell" data-act="qtsell">Sell</button></div>
      <div class="qt-presets">${st.sellPresets.map(v => `<button data-act="qs" data-v="${v}">${v}%</button>`).join('')}<button class="qt-edit" data-act="qtsettings" title="Edit presets">✎</button></div>
      <div class="row"><div class="qt-fees" data-act="qtsettings">${feeRow(st.sell)}</div><div class="grow"></div><button class="qt-init" data-act="sellinit" title="Sell enough to recover your initial investment">SELL INIT</button></div>
      <div class="qt-est" id="qt-sest"></div>
    </div>
    <div id="tr-pending"></div>
  </div>`;
};
const quickTradeUpdate = t => {
  const p = S.player, st = p.settings;
  txt('qt-bal', '◎ ' + T.sol(p.sol, 2));
  const amt = parseFloat($('#qt-buy')?.value);
  let est = '';
  if (amt > 0) {
    const q = T.quoteBuy(t, amt);
    if (q) {
      const impact = (q.net / q.tok) / T.px(t) - 1;
      const risk = T.mevRisk(amt, st.buy.slip, st.buy.bribe);
      est = `≈ <b class="mono">${T.num(q.tok)}</b> $${esc(t.ticker)} · impact <b class="${impact > 0.1 ? 'down' : ''}">${T.pct(impact)}</b> · MEV risk <b class="${risk > 0.2 ? 'down' : risk > 0.05 ? 'warnc' : 'up'}">${risk > 0.2 ? 'high' : risk > 0.05 ? 'medium' : 'low'}</b>`;
    } else est = '<span class="down">No liquidity</span>';
  }
  live('qt-best', est);
  const pos = p.pos[t.id];
  const sp = parseFloat($('#qt-sell')?.value);
  let sest = '';
  if (pos && sp > 0) { const q = T.quoteSell(t, pos.a * Math.min(100, sp) / 100); if (q) sest = `≈ <b class="mono">${money(q.sol)}</b> for ${T.num(pos.a * Math.min(100, sp) / 100)} $${esc(t.ticker)}`; }
  live('qt-sest', sest);
  // order summary
  const hist = p.hist.filter(h => h.tok === t.id);
  let bought = 0, sold = 0;
  for (const h of hist) { if (h.side === 'b') bought += h.sol; else sold += h.sol; }
  const remain = pos ? T.posValue(t, pos.a) : 0;
  const pl = sold + remain - bought;
  const plp = bought > 0 ? pl / bought : 0;
  live('qt-order', `<div class="qt-boxes"><div><small>BOUGHT</small><b class="up">${money(bought)}</b></div><div><small>SOLD</small><b class="down">${money(sold)}</b></div><div><small>REMAINING</small><b>${money(remain)}</b></div></div>
    <div class="qt-pnl ${T.cls(pl)}"><small>PNL CHANGE</small><b>${pl >= 0 ? '+' : ''}${money(pl)}</b><span>(${T.pct(plp)})</span></div>
    ${pos ? `<div class="qt-hold">Holding <b class="mono">${T.num(pos.a)}</b> (${(pos.a / T.circ(t) * 100).toFixed(2)}%) · avg buy MC <b class="mono">${pos.c > 0 ? mcu(pos.c / pos.a * T.circ(t)) : '—'}</b></div>` : ''}`);
  const pend = p.pending.filter(o => o.tok === t.id);
  live('tr-pending', pend.map(o => `<div class="pend"><span class="spin"></span>${o.side === 'b' ? 'Buying with ' + T.sol(o.amt) + ' SOL' : 'Selling ' + T.num(o.amt)} · confirming…</div>`).join(''));
};
T.tradeSettingsHTML = () => {
  const st = S.player.settings;
  const side = (k, c) => `<div><h4 class="${k === 'buy' ? 'up' : 'down'}">${k.toUpperCase()}</h4>
    <label class="lbl">Slippage</label><div class="inp"><input id="ts-${k}-slip" type="number" step="1" min="1" max="100" value="${Math.round(c.slip * 100)}"><span>%</span></div>
    <label class="lbl">Priority fee</label><div class="inp"><input id="ts-${k}-prio" type="number" step="0.0001" min="0" value="${c.prio}"><span>SOL</span></div>
    <label class="lbl">Bribe (tip)</label><div class="inp"><input id="ts-${k}-bribe" type="number" step="0.0001" min="0" value="${c.bribe}"><span>SOL</span></div></div>`;
  return `<div class="grid2">${side('buy', st.buy)}${side('sell', st.sell)}</div>
    <label class="lbl">Buy presets (SOL)</label><input id="ts-bp" value="${st.buyPresets.join(', ')}">
    <label class="lbl">Sell presets (%)</label><input id="ts-sp" value="${st.sellPresets.join(', ')}">
    <p class="dim small">Priority fee and bribe make confirmations faster. A bribe of 0.001+ SOL also keeps MEV bots from sandwiching your buys; wide slippage invites them.</p>`;
};

const drawTokChart = t => {
  const cv = $('#chart');
  if (!cv) return;
  const [key, f, iv] = TF[U.tf];
  const data = T.aggregate(t[key], f, iv);
  const markers = S.player.hist.filter(h => h.tok === t.id).map(h => ({ t: h.t, side: h.side }));
  let bs = 0, ba = 0, ss = 0, sa = 0;
  for (const h of S.player.hist) if (h.tok === t.id) { if (h.side === 'b') { bs += h.sol; ba += h.amt; } else { ss += h.sol; sa += h.amt; } }
  T.drawCandles(cv, data, { fmt: mcu, zoom: U.zoom, iv: iv * f, markers, hover: U.hover, avgBuy: ba ? bs / ba * T.circ(t) : 0, avgSell: sa ? ss / sa * T.circ(t) : 0 });
};

const TT = {
  trades: t => `<table class="list small"><thead><tr><th>Wallet</th><th>Type</th><th>SOL</th><th>Tokens</th><th>MC</th><th>Time</th></tr></thead><tbody>
    ${t.trades.slice(-40).reverse().map(tr => `<tr class="${tr.w === 'you' ? 'yourow' : ''}"><td>${walletName(t, tr.w)}</td><td class="${tr.s === 'b' ? 'up' : 'down'}">${tr.s === 'b' ? 'Buy' : 'Sell'}</td>
      <td class="mono">${T.sol(tr.sol)}</td><td class="mono">${T.num(tr.a)}</td><td class="mono">${mcu(tr.mc)}</td><td class="dim">${ago(tr.t)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No trades yet</td></tr>'}</tbody></table>`,
  holders: t => {
    const hl = T.holderList(t), circ = T.circ(t);
    const poolRow = t.stage === 'pool' ? `<tr><td>${t.route === 'custom' ? 'Custom pool' : 'Liquidity pool'}</td><td class="mono">${T.num(t.pTok)}</td><td class="mono">${(t.pTok / circ * 100).toFixed(2)}%</td><td></td></tr>`
      : `<tr><td>Bonding curve</td><td class="mono">${T.num(C.SUPPLY - t.sold - (C.SUPPLY - C.CURVE_TOK))}</td><td class="mono">${((C.CURVE_TOK - t.sold) / circ * 100).toFixed(2)}%</td><td class="dim">+ ${T.num(C.SUPPLY - C.CURVE_TOK)} reserved for migration</td></tr>`;
    return `<p class="dim small">${hl.length} holders</p><table class="list small"><thead><tr><th>Wallet</th><th>Amount</th><th>% supply</th><th></th></tr></thead><tbody>${poolRow}
      ${hl.slice(0, 25).map(([w, a]) => `<tr class="${w === 'you' ? 'yourow' : ''}"><td>${walletName(t, w)}</td><td class="mono">${T.num(a)}</td><td class="mono">${(a / circ * 100).toFixed(2)}%</td>
      <td><div class="prog thin"><i style="width:${Math.min(100, a / circ * 400)}%"></i></div></td></tr>`).join('')}</tbody></table>`;
  },
  community: t => `<div class="row gap12"><div class="kv"><small>MEMBERS</small><b class="mono">${Math.round(t.members)}</b></div>
      <div class="kv"><small>ATTENTION</small><b>${meter(t.hype / 1.5)}</b></div><div class="kv"><small>POSTS (5M)</small><b class="mono">${t.feed.filter(f => S.time - f.t < 300).length}</b></div>
      <div class="kv"><small>MOOD</small><b>${chatMood(t)}</b></div>${t.cto ? '<div class="kv"><small>STATUS</small><b class="up">Community takeover</b></div>' : ''}</div>
      <div class="chat">${t.feed.slice(-30).reverse().map(f => `<div class="msg ${f.w === 'sys' ? 'sysm' : ''} ${f.w === 'you' ? 'youm' : ''}"><div>${walletName(t, f.w)} ${f.pl !== undefined ? `<span class="tag ${f.pl >= 0 ? 'up' : 'bad'}">holder ${T.pct(f.pl, 0)}</span>` : ''} <i class="dim">${ago(f.t)}</i></div><p>${esc(f.text)}</p></div>`).join('') || '<p class="empty">Quiet so far.</p>'}</div>`,
  investigate: t => {
    const sig = T.signals(t);
    const risk = sig.reduce((a, s) => a + (s.lvl === 'bad' ? 2 : s.lvl === 'warn' ? 1 : 0), 0);
    const rl = risk >= 4 ? ['High', 'bad'] : risk >= 2 ? ['Medium', 'warn'] : ['Low', 'good'];
    return `<div class="risk ${rl[1]}">Observed risk: <b>${rl[0]}</b><span class="dim small"> — based only on public on-chain signals. Not a guarantee.</span></div>
      <div class="signals">${sig.map(s => `<div class="sig ${s.lvl}"><b>${s.title}</b><span>${s.text}</span></div>`).join('')}</div>`;
  },
  about: t => `<div class="kvs wide">
      <div><span>Description</span><b>${esc(t.desc) || '<i class="dim">No description provided.</i>'}</b></div>
      <div><span>Narrative</span><b>${T.NARRATIVES[t.narrative].label}${t.narrative === S.hotNarr ? ' 🔥 (hot right now)' : ''}</b></div>
      <div><span>Created</span><b>${ago(t.created)} ago · ${T.clock(t.created)}</b></div>
      <div><span>Route</span><b>${t.route === 'custom' ? 'Custom pool' : 'Launchpad bonding curve'}</b></div>
      <div><span>Stage</span><b>${t.stage === 'curve' ? 'Bonding curve' : 'Pool'}</b></div>
      <div><span>Total supply</span><b class="mono">${T.num(T.circ(t))}</b></div>
      <div><span>Lifetime volume</span><b class="mono">${T.sol(t.vol)} SOL · ${t.buys} buys / ${t.sells} sells</b></div>
      <div><span>Fees</span><b>${t.stage === 'curve' ? 'Curve: 0.95% protocol + 0.10% creator' : 'Pool: 0.25% LP + 0.05% protocol + 0.05% creator'}</b></div>
      <div><span>Token address</span><b class="mono small">${t.addr}</b></div></div>`,
  creator: () => '',
};

const chatMood = t => {
  const rec = t.feed.filter(f => S.time - f.t < 300 && f.pl !== undefined);
  if (rec.length < 3) return '<span class="dim">quiet</span>';
  const g = rec.filter(f => f.pl >= 0).length / rec.length;
  return g > 0.65 ? '<span class="up">bullish</span>' : g < 0.35 ? '<span class="down">bearish</span>' : '<span class="warnc">mixed</span>';
};
const composerHTML = t => { const pr = S.player.profile; return `<div class="composer">
  <div class="row">${pic(pr.img, 38)}<div><b class="youc">${esc(pr.handle)}</b><br><span class="dim small" id="cp-reach"></span></div></div>
  <textarea id="call-text" rows="2" maxlength="200" placeholder="Share your take on $${esc(t.ticker)}… e.g. strong holders, chart about to break out"></textarea>
  <div class="row"><div class="seg sm callseg"><button data-act="callside" data-v="bull" class="${(U.callSide || 'bull') === 'bull' ? 'on' : ''}">🟢 Bullish</button><button data-act="callside" data-v="bear" class="${U.callSide === 'bear' ? 'on' : ''}">🔴 Bearish</button></div><div class="grow"></div><button class="primary" data-act="postcall">Post</button></div>
  <p class="dim small">Bullish posts send your followers in to buy; bearish posts scare holders. Your call is judged over the next 15 minutes and moves your reputation. Selling right after a bullish call is seen as dumping on followers.</p></div>`; };
const meter = v => `<span class="meter"><i style="width:${T.clamp(v, 0, 1) * 100}%"></i></span>`;

T.signals = t => {
  const circ = T.circ(t), out = [];
  const hl = T.holderList(t);
  const devH = t.h[t.creator] || 0;
  const devPct = devH / circ;
  out.push({ lvl: devPct > 0.1 ? 'bad' : devPct > 0.04 ? 'warn' : 'good', title: `Creator holds ${(devPct * 100).toFixed(1)}%`, text: t.dev0 ? `Started with ${(t.dev0 / circ * 100).toFixed(1)}% of supply.` : 'The creator did not buy at launch.' });
  if (t.devSold) out.push({ lvl: 'bad', title: 'Creator sold', text: `The creator wallet sold ${ago(t.devSoldAt)} ago.` });
  const bund = t.bundles.filter(b => t.h[b]);
  const bundPct = bund.reduce((a, b) => a + t.h[b], 0) / circ;
  if (t.bundles.length) out.push({ lvl: bundPct > 0.05 ? 'bad' : 'warn', title: `${t.bundles.length} clustered launch wallets`, text: `Similar sizes and submission times across addresses at launch. ${bund.length} still hold ${(bundPct * 100).toFixed(1)}%.` });
  const top10 = hl.filter(([w]) => w !== 'you').slice(0, 10).reduce((a, [, x]) => a + x, 0) / circ;
  out.push({ lvl: top10 > 0.4 ? 'bad' : top10 > 0.25 ? 'warn' : 'good', title: `Top 10 holders: ${(top10 * 100).toFixed(1)}%`, text: top10 > 0.25 ? 'Ownership is concentrated. New traders may hesitate.' : 'Ownership is reasonably spread out.' });
  const early = Object.keys(t.early).length;
  out.push({ lvl: early > 12 ? 'warn' : 'good', title: `${early} wallets bought in the first 30s`, text: early > 12 ? 'Many early buyers may take profit quickly.' : 'Moderate early activity.' });
  if (t.perms) {
    out.push({ lvl: t.perms.lp === 'creator' ? 'bad' : 'good', title: t.perms.lp === 'creator' ? 'Creator can withdraw liquidity' : 'Liquidity permanently locked', text: 'Custom pool permission.' });
    if (t.perms.mint) out.push({ lvl: 'bad', title: 'Mint authority retained', text: 'Additional supply can be minted.' });
    if (t.perms.freeze) out.push({ lvl: 'bad', title: 'Freeze authority retained', text: 'Wallet transfers can be frozen.' });
  }
  const calls = (S.calls || []).filter(c => c.tok === t.id);
  if (calls.length) {
    const c = calls[calls.length - 1], k = S.kols.find(x => x.id === c.k);
    out.push({ lvl: 'warn', title: `Called by ${calls.length} caller${calls.length > 1 ? 's' : ''}`, text: `Last: ${k ? k.h : '?'} at MC ${mcu(c.mc)}, ${ago(c.t)} ago. Callers buy before posting and often sell into their followers.` });
  }
  if (t.cto) out.push({ lvl: 'good', title: 'Community takeover', text: 'The creator left; holders are running the project.' });
  const liq = T.liquidity(t);
  out.push({ lvl: liq < 5 ? 'warn' : 'good', title: `Liquidity ${T.sol(liq)} SOL`, text: t.stage === 'curve' ? 'SOL deposited in the bonding curve.' : 'SOL in the pool.' });
  let b5 = 0, s5 = 0;
  for (const tr of t.trades) if (S.time - tr.t < 300) { if (tr.s === 'b') b5 += tr.sol; else s5 += tr.sol; }
  out.push({ lvl: s5 > b5 * 1.3 ? 'warn' : 'good', title: `5m flow: ${T.sol(b5)} in / ${T.sol(s5)} out`, text: s5 > b5 * 1.3 ? 'Selling currently exceeds buying pressure.' : 'Buying is keeping up with selling.' });
  return out;
};

// ---------- creator tools (inside token view) ----------
const creatorStatic = t => `
  <div class="ctools">
    <div class="cbox"><h4>Post to your community</h4><div class="btngrid">${Object.entries(T.POSTS).map(([k, p]) => `<button class="secondary" data-act="post" data-v="${k}" title="${esc(p.desc)}"><b>${p.label}</b><small>${p.desc}</small></button>`).join('')}</div><div id="cr-postcd" class="dim small"></div><div id="cr-q"></div></div>
    <div class="cbox"><h4>Paid caller post</h4><p class="dim small">Pay a caller to post your coin. Their followers rush in for a minute — and the caller usually sells into them.</p>
      <div class="row"><select id="kol-sel">${S.kols.slice().sort((a, b) => b.f - a.f).map(k => `<option value="${k.id}">${k.h} — ${T.num(k.f, 0)} followers — ${T.kolPrice(k)} SOL</option>`).join('')}</select>
      <button class="primary" data-act="buycall">Pay</button></div><div id="cr-kol"></div></div>
    <div class="cbox"><h4>Outreach campaign</h4>
      <div class="grid2"><div><label class="lbl">Audience</label><select id="cp-aud">${Object.entries(T.AUDIENCES).map(([k, a]) => `<option value="${k}">${a.label} — ${a.cost} SOL/min</option>`).join('')}</select></div>
      <div><label class="lbl">Budget</label><div class="inp"><input id="cp-budget" type="number" step="any" value="1"><span>SOL</span></div></div></div>
      <div id="cr-camp"></div></div>
    <div class="cbox"><h4>Community activities <span class="dim small">(max 2 at once)</span></h4><div class="btngrid">${Object.entries(T.ACTIVITIES).map(([k, a]) => `<button class="secondary" data-act="activity" data-v="${k}"><b>${a.label}</b><small>${a.desc}</small></button>`).join('')}</div><div id="cr-acts"></div></div>
    <div class="cbox"><h4>Volume bot</h4><p class="dim small">A funded wallet that buys and sells your coin on a timer. It creates visible volume but pays fees on every trade.</p>
      <div class="grid3"><div><label class="lbl">Fund</label><div class="inp"><input id="vb-fund" type="number" step="any" value="1"><span>SOL</span></div></div>
      <div><label class="lbl">Trade size</label><div class="inp"><input id="vb-size" type="number" step="any" value="0.1"><span>SOL</span></div></div>
      <div><label class="lbl">Every</label><div class="inp"><input id="vb-every" type="number" step="1" value="5"><span>sec</span></div></div></div>
      <div id="cr-bot"></div></div>
    <div class="cbox"><h4>Earnings & liquidity</h4><div id="cr-fees"></div></div>
  </div>`;
const creatorLive = t => {
  const cd = Math.max(0, 60 - (S.time - t.lastPost));
  live('cr-postcd', cd > 0 ? `Next post available in ~${Math.ceil(cd)}s (some posts have longer cooldowns)` : `Members: <b>${Math.round(t.members)}</b> · attention ${meter(t.hype / 1.5)}`);
  const nq = (t.questions || []).length;
  live('cr-q', nq ? `<div class="campbox"><span class="tag warn">${nq} OPEN QUESTION${nq > 1 ? 'S' : ''}</span> Unanswered questions slowly cost members. <button class="secondary" data-act="answer">Answer all</button></div>` : '<p class="dim small">No open questions from your community.</p>');
  const q = S.kols.filter(k => k.queue.some(j => j.tok === t.id));
  live('cr-kol', q.length ? q.map(k => `<div class="pend"><span class="spin"></span>${k.h} will post soon…</div>`).join('') : '');
  const c = t.campaign;
  live('cr-camp', c ? `<div class="campbox"><span class="tag ${c.on ? 'up' : 'dim'}">${c.on ? 'RUNNING' : 'PAUSED'}</span> ${T.AUDIENCES[c.aud].label} · spent <b class="mono">${T.sol(c.spent)}</b> / ${T.sol(c.budget)} SOL ${meter(c.spent / c.budget)}
      <div class="quick"><button data-act="camp-toggle">${c.on ? 'Pause' : 'Resume'}</button><button data-act="camp-stop">Stop</button></div></div>`
    : `<button class="primary wide" data-act="camp-start">Start campaign</button>`);
  const acts = Object.entries(t.acts).filter(([, a]) => a.until > S.time);
  live('cr-acts', acts.length ? acts.map(([k, a]) => `<div class="pend"><span class="spin"></span>${T.ACTIVITIES[k].label} · ${Math.ceil(a.until - S.time)}s left</div>`).join('') : '');
  const b = S.player.bot;
  live('cr-bot', b ? `<div class="campbox"><span class="tag up">RUNNING</span> on $${esc(S.tokens[b.tok]?.ticker || '?')} · ${b.trades} trades · ${T.sol(b.vol)} SOL volume · wallet ${T.sol(b.sol)} SOL
      <div class="quick"><button data-act="bot-stop">Stop & withdraw</button></div></div>` : `<button class="secondary wide" data-act="bot-start">Start volume bot</button>`);
  live('cr-fees', `<div class="kvs"><div><span>Unclaimed creator fees</span><b class="mono up">${T.sol(t.creatorFees)} SOL</b></div><div><span>Lifetime earned</span><b class="mono">${T.sol(t.creatorEarned)} SOL</b></div><div><span>Your reputation</span><b>${Math.round(S.player.rep)}/100</b></div></div>
    <div class="quick"><button class="primary" data-act="claim" data-id="${t.id}">Claim fees</button>${t.perms && t.perms.lp === 'creator' && !t.lpPulled ? '<button class="sellb" data-act="pull">Withdraw pool liquidity</button>' : ''}</div>`);
};

// ---------- portfolio ----------
VIEWS.portfolio = {
  build: () => `
  <div class="cards4">
    <div class="card stat"><small>NET WORTH</small><b id="pf-nw"></b><span id="pf-nwp"></span></div>
    <div class="card stat"><small>SOL BALANCE</small><b id="pf-sol"></b><span class="dim">available to trade</span></div>
    <div class="card stat"><small>REALIZED P&L</small><b id="pf-real"></b><span class="dim" id="pf-wl"></span></div>
    <div class="card stat"><small>UNREALIZED P&L</small><b id="pf-unr"></b><span class="dim" id="pf-fees"></span></div>
  </div>
  <div class="card"><h3>Net worth</h3><canvas id="nwchart" class="nwc"></canvas></div>
  <div class="card"><h3>Positions</h3><div class="tablewrap"><table class="list"><thead><tr><th>Token</th><th>Amount</th><th>MC</th><th>Cost</th><th>Value</th><th>P&L</th><th></th></tr></thead><tbody id="pf-pos"></tbody></table></div></div>
  <div class="grid2">
    <div class="card"><h3>Open orders</h3><div id="pf-orders"></div></div>
    <div class="card"><h3>Pending transactions</h3><div id="pf-pending"></div></div>
  </div>
  <div class="card"><h3>Trade history</h3><div class="tablewrap"><table class="list small"><thead><tr><th>Time</th><th>Token</th><th>Side</th><th>SOL</th><th>Tokens</th><th>MC</th><th>P&L</th><th>Source</th></tr></thead><tbody id="pf-hist"></tbody></table></div></div>`,
  update: () => {
    const p = S.player, nw = T.netWorth(S);
    txt('pf-nw', T.sol(nw) + ' SOL');
    txt('pf-nwp', T.pct(nw / p.startNW - 1) + ' since start', T.cls(nw / p.startNW - 1));
    txt('pf-sol', T.sol(p.sol) + ' SOL');
    txt('pf-real', (p.realized >= 0 ? '+' : '') + T.sol(p.realized) + ' SOL', T.cls(p.realized));
    txt('pf-wl', `${p.stats.wins} wins · ${p.stats.losses} losses`);
    let unr = 0;
    const rows = Object.entries(p.pos).map(([id, pos]) => {
      const t = S.tokens[id]; if (!t) return '';
      const val = T.posValue(t, pos.a), u = val - pos.c; unr += u;
      return `<tr data-act="open" data-id="${id}"><td><div class="tk">${avatar(t, 30)}<div><b>${esc(t.name)}</b> ${flags(t)}<br><small class="dim">$${esc(t.ticker)}</small></div></div></td>
        <td class="mono">${T.num(pos.a)}</td><td class="mono">${mcu(T.mcap(t))}</td><td class="mono">${T.sol(pos.c)}</td><td class="mono">${T.sol(val)}</td>
        <td>${pnl(u)} ${pos.c > 0 ? chg(u / pos.c) : ''}</td>
        <td><div class="quick nowrap"><button data-act="psell" data-id="${id}" data-v="0.5">50%</button><button class="sellb" data-act="psell" data-id="${id}" data-v="1">Sell all</button></div></td></tr>`;
    }).join('');
    live('pf-pos', rows || '<tr><td colspan="7" class="empty">No open positions. Find something on Discover.</td></tr>');
    txt('pf-unr', (unr >= 0 ? '+' : '') + T.sol(unr) + ' SOL', T.cls(unr));
    txt('pf-fees', `${T.sol(p.feesPaid)} SOL paid in tx & priority fees`);
    live('pf-orders', p.orders.length ? p.orders.map(o => { const t = S.tokens[o.tok]; return `<div class="ord"><span class="tag ${o.kind}">${{ tp: 'TP', sl: 'SL', limit: 'BUY' }[o.kind]}</span><b data-act="open" data-id="${o.tok}" class="link">$${esc(t?.ticker || '?')}</b>
      <span class="mono">${o.kind === 'tp' ? '≥' : '≤'} ${o.usd ? T.usd(o.mc) : mcu(o.mc)}</span><span class="dim">${o.kind === 'limit' ? T.sol(o.sol) + ' SOL' : Math.round(o.pct * 100) + '%'}</span><span class="dim">now ${t ? mcu(T.mcap(t)) : '—'}</span>
      <button class="x" data-act="cancelorder" data-id="${o.id}">✕</button></div>`; }).join('') : '<p class="dim">No open orders. Add take-profit, stop-loss or limit buys from a token page.</p>');
    live('pf-pending', p.pending.length ? p.pending.map(o => `<div class="pend"><span class="spin"></span>${o.side === 'b' ? 'Buy' : 'Sell'} $${esc(S.tokens[o.tok]?.ticker || '?')} · ${o.side === 'b' ? T.sol(o.amt) + ' SOL' : T.num(o.amt)}</div>`).join('') : '<p class="dim">Nothing confirming.</p>');
    live('pf-hist', p.hist.slice(-80).reverse().map(h => `<tr ${S.tokens[h.tok] ? `data-act="open" data-id="${h.tok}"` : ''}><td class="dim">${T.clock(h.t)}</td><td><div class="tk">${pic(h.img || (S.tokens[h.tok] && S.tokens[h.tok].img), 22)} $${esc(h.tk)}</div></td><td class="${h.side === 'b' ? 'up' : 'down'}">${h.side === 'b' ? 'Buy' : 'Sell'}</td>
      <td class="mono">${T.sol(h.sol)}</td><td class="mono">${T.num(h.amt)}</td><td class="mono">${mcu(h.mc)}</td><td>${h.side === 's' ? pnl(h.pnl) : ''}</td><td class="dim">${h.src}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No trades yet.</td></tr>');
    const cv = $('#nwchart');
    if (cv) T.drawLine(cv, [...p.nw, [S.time, nw]], { base: p.startNW });
  },
};

// ---------- launch ----------
const gallery = (list, sel, act) => list.map(f => `<button data-act="${act}" data-v="${esc(f)}" class="${f === sel ? 'on' : ''}">${pic(f, 52)}</button>`).join('');
const launchImages = () => { const narr = $('#l-narr')?.value || S.hotNarr; const list = U.allImgs ? T.ALLIMG : T.narrImages(narr).concat(T.IMAGES.coin || [], T.IMAGES.diamond || [], T.IMAGES.fire || []); if (U.launchImg && U.launchImg.startsWith('data:')) list.unshift(U.launchImg); if (!U.launchImg) U.launchImg = list[0]; return gallery(list, U.launchImg, 'pickimg'); };
VIEWS.launch = {
  build: () => `
  <div class="launch">
    <div class="card">
      <h2>Launch a coin</h2>
      <p class="dim">A launch does not come with a fanbase. Build attention with posts, campaigns and activities from the creator tools.</p>
      <div class="grid2">
        <div><label class="lbl">Name</label><input id="l-name" maxlength="32" placeholder="e.g. Sleepy Capybara"></div>
        <div><label class="lbl">Ticker</label><input id="l-ticker" maxlength="10" placeholder="e.g. SLEEPY"></div>
      </div>
      <label class="lbl">Image</label>
      <div class="imgpick" id="l-imgs">${launchImages()}</div>
      <div class="row"><label class="secondary filebtn">⬆ Upload your own image<input type="file" id="l-upload" accept="image/*"></label><button class="ghost" data-act="imgall">${U.allImgs ? 'Only this narrative' : 'Show all images'}</button><span class="dim small">Photos are public domain / CC0.</span></div>
      <div class="grid2">
        <div><label class="lbl">Narrative</label><select id="l-narr">${T.NARR_KEYS.map(k => `<option value="${k}" ${k === S.hotNarr ? 'selected' : ''}>${T.NARRATIVES[k].label}${k === S.hotNarr ? ' 🔥 hot' : ''}</option>`).join('')}</select></div>
      </div>
      <label class="lbl">Description</label><textarea id="l-desc" maxlength="280" rows="2" placeholder="What is this coin about?"></textarea>
      <label class="lbl">Route</label>
      <div class="seg"><button data-act="route" data-v="curve" class="${U.launchRoute === 'curve' ? 'on' : ''}">Launchpad bonding curve</button><button data-act="route" data-v="custom" class="${U.launchRoute === 'custom' ? 'on' : ''}">Custom pool</button></div>
      <div id="l-custom" class="${U.launchRoute === 'custom' ? '' : 'hidden'}">
        <div class="grid2">
          <div><label class="lbl">Pool liquidity</label><div class="inp"><input id="l-liq" type="number" step="any" value="3"><span>SOL</span></div></div>
          <div><label class="lbl">Supply into the pool</label><div class="inp"><input id="l-poolpct" type="number" min="10" max="100" value="80"><span>%</span></div></div>
        </div>
        <label class="lbl">Permissions (visible to every trader in Investigation)</label>
        <div class="checks">
          <label><input type="radio" name="l-lp" value="locked" checked> Liquidity permanently locked</label>
          <label><input type="radio" name="l-lp" value="creator"> Creator can withdraw liquidity</label>
          <label><input type="checkbox" id="l-mint"> Keep mint authority</label>
          <label><input type="checkbox" id="l-freeze"> Keep freeze authority</label>
        </div>
        <p class="dim small">Risky permissions make traders hesitate. Pool funding sets the initial price; market cap is a mark, not withdrawable SOL.</p>
      </div>
      <div id="l-curve" class="${U.launchRoute === 'curve' ? '' : 'hidden'}">
        <label class="lbl">Initial buy (optional)</label><div class="inp"><input id="l-init" type="number" step="any" value="0.5"><span>SOL</span></div>
      </div>
      <button class="primary wide big" data-act="launch">Launch coin</button>
    </div>
    <div class="card"><h3>Preview</h3><div id="l-prev"></div></div>
  </div>`,
  update: () => {
    const name = $('#l-name')?.value || 'Your coin', tk = ($('#l-ticker')?.value || 'TICKER').toUpperCase();
    const narr = $('#l-narr')?.value || S.hotNarr;
    let html = `<div class="tk big">${pic(U.launchImg, 64)}<div><h2>${esc(name)}</h2><span class="dim">$${esc(tk)} · ${T.NARRATIVES[narr].label}${narr === S.hotNarr ? ' 🔥' : ''}</span></div></div>`;
    if (U.launchRoute === 'curve') {
      const init = Math.max(0, +$('#l-init')?.value || 0);
      const fake = { stage: 'curve', vSol: C.V_SOL0, vTok: C.V_TOK0, sold: 0, realSol: 0, pSol: 0, pTok: 0 };
      const q = init > 0 ? T.quoteBuy(fake, init) : null;
      html += `<div class="kvs"><div><span>Starting market cap</span><b class="mono">${mcu(C.V_SOL0 / C.V_TOK0 * C.SUPPLY)}</b></div>
        <div><span>Your initial tokens</span><b class="mono">${q ? T.num(q.tok) + ` (${(q.tok / C.SUPPLY * 100).toFixed(2)}%)` : '—'}</b></div>
        <div><span>Total cost</span><b class="mono">${T.sol(C.LAUNCH_COST + init)} SOL</b></div>
        <div><span>Graduation</span><b>~85 SOL deposited into the curve</b></div>
        <div><span>Creator fee</span><b>0.10% of curve volume, 0.05% after graduation</b></div></div>`;
    } else {
      const liq = +$('#l-liq')?.value || 0, pp = T.clamp(+$('#l-poolpct')?.value || 80, 10, 100) / 100;
      const mc = liq > 0 ? liq / (C.SUPPLY * pp) * C.SUPPLY : 0;
      html += `<div class="kvs"><div><span>Starting market cap</span><b class="mono">${mcu(mc)}</b></div>
        <div><span>Your allocation</span><b class="mono">${T.num(C.SUPPLY * (1 - pp))} (${Math.round((1 - pp) * 100)}%)</b></div>
        <div><span>Total cost</span><b class="mono">${T.sol(C.LAUNCH_COST + 0.1 + liq)} SOL</b></div>
        <div><span>Creator fee</span><b>0.05% of pool volume</b></div></div>`;
    }
    html += `<p class="dim small">Balance: ${T.sol(S.player.sol)} SOL · Reputation ${Math.round(S.player.rep)}/100 (affects how much attention a new launch gets).</p>`;
    live('l-prev', html);
  },
};

// ---------- studio ----------
VIEWS.studio = {
  build: () => `
  <div class="cards4">
    <div class="card stat"><small>TOKENS LAUNCHED</small><b id="st-n"></b><span class="dim">all time</span></div>
    <div class="card stat"><small>UNCLAIMED FEES</small><b id="st-unc"></b><button class="primary" data-act="claim">Claim all fees</button></div>
    <div class="card stat"><small>LIFETIME CREATOR EARNINGS</small><b id="st-earn"></b><span class="dim">from your coins' volume</span></div>
    <div class="card stat"><small>REPUTATION</small><b id="st-rep"></b><span class="dim">grows with graduations, drops when you dump</span></div>
  </div>
  <div class="card"><h3>Your coins</h3><div class="tablewrap"><table class="list"><thead><tr><th>Token</th><th>Age</th><th>MC</th><th>Holders</th><th>Members</th><th>Attention</th><th>Campaign</th><th>Unclaimed</th><th>Stage</th></tr></thead><tbody id="st-rows"></tbody></table></div>
  <div class="center"><button class="primary" data-act="nav" data-v="launch">✦ Launch a new coin</button></div></div>`,
  update: () => {
    const mine = S.order.map(i => S.tokens[i]).filter(t => t.creator === 'you');
    txt('st-n', String(S.player.stats.launches));
    txt('st-unc', T.sol(mine.reduce((a, t) => a + t.creatorFees, 0)) + ' SOL');
    txt('st-earn', T.sol(mine.reduce((a, t) => a + t.creatorEarned, 0) + 0) + ' SOL');
    txt('st-rep', Math.round(S.player.rep) + ' / 100');
    live('st-rows', mine.length ? mine.map(t => `<tr data-act="open" data-id="${t.id}" data-tab="creator"><td><div class="tk">${avatar(t, 30)}<div><b>${esc(t.name)}</b> ${flags(t)}<br><small class="dim">$${esc(t.ticker)}</small></div></div></td>
      <td class="dim">${ago(t.created)}</td><td class="mono">${mcu(T.mcap(t))}</td><td class="mono">${T.holderCount(t)}</td><td class="mono">${Math.round(t.members)}</td><td>${meter(t.hype / 1.5)}</td>
      <td>${t.campaign ? `<span class="tag ${t.campaign.on ? 'up' : 'dim'}">${t.campaign.on ? 'running' : 'paused'}</span>` : '<span class="dim">—</span>'}</td><td class="mono up">${T.sol(t.creatorFees)}</td><td>${stageCell(t)}</td></tr>`).join('')
      : '<tr><td colspan="9" class="empty">You have not launched anything yet.</td></tr>');
  },
};

// ---------- profile ----------
const resultTag = c => !c.done ? '<span class="tag">LIVE</span>' : ({ great: '<span class="tag up">GREAT</span>', good: '<span class="tag up">GOOD</span>', bad: '<span class="tag bad">BAD</span>', rug: '<span class="tag bad">RUG</span>', flat: '<span class="tag dim">FLAT</span>' }[c.result] || '');
VIEWS.profile = {
  build: () => {
    const pr = S.player.profile;
    U.profImg = pr.img;
    return `<div class="card profhead">
      <img class="av" id="pr-av" src="${T.imgSrc(pr.img)}" width="96" height="96" alt="">
      <div><h2 id="pr-handle"></h2><p class="dim" id="pr-bio"></p><div class="row gap12" id="pr-stats"></div></div>
      <div class="grow"></div><div id="pr-rank" class="center"></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>Reputation</h3><div id="pr-rep"></div>
        <h4>What moves it</h4>
        <ul class="replist">
          <li class="up">Bullish call that runs 1.2×+ in 15 min: <b>+4</b> (1.8×+: <b>+7</b>, judged instantly) and new followers</li>
          <li class="up">Bearish call that drops 25%+: <b>+4</b> · Any call that doesn't blow up: <b>+1</b></li>
          <li class="up">Your coin graduates: <b>+15</b> · Winning trade (1.3×, 0.2+ SOL profit): <b>+1</b> (2×, 1+ SOL: <b>+3</b>)</li>
          <li class="up">Answering 3+ questions from your community: <b>+1</b> · Below 50, reputation slowly recovers on its own</li>
          <li class="down">Bullish call that drops 60%: <b>−3</b> · Calling a coin that rugs: <b>−2</b></li>
          <li class="down">Selling within 5 min of your own bullish call: <b>−8</b></li>
          <li class="down">Dumping your own coin: <b>−10</b> · Pulling liquidity: <b>−30</b> · Spam posting: <b>−1</b></li>
        </ul>
        <p class="dim small">Reputation decides how many followers act on your posts and whether you gain or lose followers over time.</p>
      </div>
      <div class="card"><h3>Edit profile</h3>
        <label class="lbl">Handle</label><input id="pr-h" maxlength="20" value="${esc(pr.handle)}">
        <label class="lbl">Bio</label><textarea id="pr-bio-in" rows="2" maxlength="160" placeholder="Low cap hunter. Not financial advice.">${esc(pr.bio)}</textarea>
        <label class="lbl">Profile picture</label>
        <div class="imgpick small">${gallery(T.ALLIMG, pr.img, 'pickav')}</div>
        <div class="row"><label class="secondary filebtn">⬆ Upload picture<input type="file" id="pr-upload" accept="image/*"></label><div class="grow"></div><button class="primary" data-act="saveprofile">Save profile</button></div>
      </div>
    </div>
    <details class="card devtools"><summary><h3>🧪 Test tools</h3><span class="dim small">sandbox: change your reputation, followers and balance to try things out</span></summary>
      ${[['Reputation', [['rep10', '+10'], ['repm10', '−10'], ['rep0', 'Set 0'], ['rep50', 'Set 50'], ['rep100', 'Set 100']]],
         ['Followers', [['f1k', '+1K'], ['f10k', '+10K'], ['f100k', '+100K'], ['fhalf', '−50%'], ['freset', 'Reset to 120']]],
         ['Simulate event', [['great', '🔥 Great call'], ['bad', '📉 Bad call'], ['dump', '🤡 Dump on followers'], ['grad', '🎓 Coin graduated'], ['rug', '💀 Rugpull']]],
         ['Other', [['sol10', '+10 SOL'], ['sol100', '+100 SOL'], ['cd', 'Clear call cooldown'], ['settle', 'Settle open calls now']]]]
        .map(([g, bs]) => `<div class="devrow"><span class="dim">${g}</span>${bs.map(([k, l]) => `<button class="secondary small" data-act="devtool" data-v="${k}">${l}</button>`).join('')}</div>`).join('')}
    </details>
    <div class="card"><h3>Reputation history</h3><div id="pr-log"></div></div>
    <div class="card"><h3>Your calls</h3><p class="dim small">Post calls from the Community tab of any coin.</p><div class="tablewrap"><table class="list"><thead><tr><th>Coin</th><th>Take</th><th>Comment</th><th>MC at call</th><th>Peak</th><th>Low</th><th>Reach</th><th>Result</th><th>When</th></tr></thead><tbody id="pr-calls"></tbody></table></div></div>
    <div class="card"><h3>Caller leaderboard</h3><div class="tablewrap"><table class="list"><thead><tr><th>#</th><th>Caller</th><th>Followers</th><th>Reputation</th><th>Hit rate</th><th>Calls</th></tr></thead><tbody id="pr-lb"></tbody></table></div></div>`;
  },
  update: () => {
    const p = S.player, pr = p.profile;
    txt('pr-handle', pr.handle);
    txt('pr-bio', pr.bio || 'No bio yet.');
    const done = pr.calls.filter(c => c.done && c.side === 'bull');
    const hits = done.filter(c => c.result === 'great' || c.result === 'good').length;
    live('pr-stats', `<div class="kv"><small>FOLLOWERS</small><b class="mono">${T.num(pr.followers, 0)}</b></div><div class="kv"><small>REPUTATION</small><b>${Math.round(p.rep)}/100</b></div>
      <div class="kv"><small>CALLS</small><b class="mono">${pr.calls.length}</b></div><div class="kv"><small>HIT RATE</small><b class="mono">${done.length ? Math.round(hits / done.length * 100) + '%' : '—'}</b></div>
      <div class="kv"><small>FOLLOWER TRUST</small><b class="mono">${Math.round(T.trust(p.rep) * 100)}%</b></div>`);
    const lb = T.leaderboard(S), rank = lb.findIndex(r => r.you) + 1;
    live('pr-rank', `<small class="dim">CALLER RANK</small><h2>#${rank}</h2><span class="dim small">of ${lb.length}</span>`);
    live('pr-rep', `<div class="repbar"><i style="width:${p.rep}%"></i><span>${Math.round(p.rep)}</span></div>`);
    live('pr-log', pr.log.length ? pr.log.slice(-15).reverse().map(l => `<div class="ord"><span class="tag ${l.dr >= 0 ? 'up' : 'bad'}">${l.dr >= 0 ? '+' : ''}${l.dr} rep</span><span class="mono ${l.df >= 0 ? 'up' : 'down'}">${l.df >= 0 ? '+' : ''}${T.num(l.df, 0)} followers</span><span>${esc(l.reason)}</span><span class="dim" style="margin-left:auto">${ago(l.t)} ago</span></div>`).join('') : '<p class="dim">Nothing yet. Post a call or launch a coin.</p>');
    live('pr-calls', pr.calls.slice(-40).reverse().map(c => `<tr ${S.tokens[c.tok] ? `data-act="open" data-id="${c.tok}"` : ''}><td><div class="tk">${pic(c.img, 26)} $${esc(c.tk)}</div></td>
      <td class="${c.side === 'bull' ? 'up' : 'down'}">${c.side === 'bull' ? 'Bullish' : 'Bearish'}</td><td class="wrapcell">${esc(c.text)}</td><td class="mono">${mcu(c.mc)}</td>
      <td class="mono up">${(c.peak / c.mc).toFixed(2)}×</td><td class="mono down">${(c.low / c.mc).toFixed(2)}×</td><td class="mono">${T.num(c.reach, 0)}</td><td>${resultTag(c)}${c.dumped ? ' <span class="tag bad">DUMPED</span>' : ''}</td><td class="dim">${ago(c.t)} ago</td></tr>`).join('') || '<tr><td colspan="9" class="empty">No calls yet.</td></tr>');
    live('pr-lb', lb.map((r, i) => `<tr class="${r.you ? 'yourow' : ''}"><td class="mono">${i + 1}</td><td><div class="tk">${pic(r.img, 28)}<b class="${r.you ? 'youc' : 'kol'}">${esc(r.h)}</b></div></td><td class="mono">${T.num(r.f, 0)}</td>
      <td><span class="meter"><i style="width:${r.rep}%"></i></span> <span class="mono">${Math.round(r.rep)}</span></td><td class="mono">${r.hit === null ? '—' : Math.round(r.hit * 100) + '%'}</td><td class="mono">${r.n}</td></tr>`).join(''));
  },
};

// ---------- career ----------
VIEWS.career = {
  build: () => `<div class="grid2"><div class="card" id="cr-level"></div><div class="card" id="cr-stats"></div></div><div class="card"><h3>Achievements</h3><div class="achs" id="cr-ach"></div></div>`,
  update: () => {
    const p = S.player, L = T.level(p.xp);
    live('cr-level', `<small class="dim">LEVEL ${L.lvl}</small><h2>${L.title}</h2><div class="prog big"><i style="width:${(L.into / L.need * 100).toFixed(1)}%"></i></div>
      <p class="dim small">${Math.floor(L.into)} / ${L.need} XP to the next level · XP comes from volume, profitable sells, launches and achievements.</p>
      <div class="kvs"><div><span>Reputation</span><b>${Math.round(p.rep)}/100 ${meter(p.rep / 100)}</b></div><div><span>Time in the market</span><b>${T.dur(S.time - S.start)}</b></div></div>`);
    const st = p.stats;
    live('cr-stats', `<h3>Stats</h3><div class="kvs">
      <div><span>Trades</span><b class="mono">${st.trades} (${st.buys} buys / ${st.sells} sells)</b></div>
      <div><span>Win rate</span><b class="mono">${st.wins + st.losses ? Math.round(st.wins / (st.wins + st.losses) * 100) + '%' : '—'}</b></div>
      <div><span>Volume traded</span><b class="mono">${T.sol(st.vol)} SOL</b></div>
      <div><span>Best trade</span><b>${pnl(st.best)} SOL ${st.bestMult ? `(${st.bestMult.toFixed(2)}×)` : ''}</b></div>
      <div><span>Worst trade</span><b>${pnl(st.worst)} SOL</b></div>
      <div><span>Coins launched / graduated</span><b class="mono">${st.launches} / ${st.grads}</b></div>
      <div><span>Creator fees claimed</span><b class="mono">${T.sol(st.claimed)} SOL</b></div>
      <div><span>Spent on promotion</span><b class="mono">${T.sol(st.spentPromo)} SOL</b></div></div>`);
    live('cr-ach', T.ACH.map(([id, icon, name, desc]) => `<div class="ach ${p.ach[id] ? 'got' : ''}"><span>${icon}</span><div><b>${name}</b><small>${desc}</small></div></div>`).join(''));
  },
};

// ---------- settings ----------
VIEWS.settings = {
  build: () => {
    return `<div class="grid2"><div class="card"><h3>Trading</h3>${T.tradeSettingsHTML()}
      <button class="primary" data-act="savesettings">Save settings</button></div>
      <div class="card"><h3>Your save</h3><p class="dim">Progress saves automatically in this browser. There is no time limit — the market keeps running as long as you play.</p>
      <div class="quick col"><button class="secondary" data-act="export">Export save file</button><label class="secondary filebtn">Import save file<input type="file" id="s-import" accept=".json,application/json"></label>
      <button class="sellb" data-act="reset">Start a new run</button></div></div></div>
      <div class="card"><h3>Keyboard</h3><p class="dim">Space: pause/resume · 1–5: speed 1×/2×/5×/10×/25× · Enter in the Buy/Sell amount: send the order · Esc: close dialogs</p></div>`;
  },
  update: () => {},
};

T.helpHTML = () => `<h2>How to play tano.trade</h2>
  <p>You start with <b>10 virtual SOL</b> in a simulated memecoin market with ~400 automated traders. There is <b>no time limit</b>: play as long as you like and your run saves automatically.</p>
  <h4>Trading</h4><ul>
  <li>New coins launch on a <b>bonding curve</b>. Buying pushes the price up; when ~85 SOL is deposited, the coin <b>graduates</b> to a pool.</li>
  <li>Trades take a moment to confirm. If the price moves more than your <b>slippage</b> allows, the trade fails. A higher <b>priority fee</b> confirms faster.</li>
  <li><b>Quick Trade</b>: presets buy or sell instantly. <b>SELL INIT</b> sells just enough to recover your initial investment. Loose slippage with no bribe invites <b>MEV sandwiches</b>.</li>
  <li><b>Callers</b> buy first, post to their followers, and often sell into the rush. Chat messages show whether the poster holds and their PnL.</li>
  <li>Use <b>Trading tools</b> on a token page for take-profit, stop-loss and limit buys that trigger on market cap.</li>
  <li>Check <b>Investigation</b> before you buy: creator holdings, clustered launch wallets, concentration and custom-pool permissions are visible. Some creators dump, pull liquidity, mint, or freeze transfers.</li></ul>
  <h4>Creating</h4><ul>
  <li>Launch your own coin from <b>Launch a coin</b>. It starts without a community.</li>
  <li>Grow attention with <b>posts</b>, paid <b>outreach campaigns</b>, <b>activities</b> and a <b>volume bot</b> in Creator tools.</li>
  <li>You earn creator fees on every trade of your coin. Claim them in the Creator studio. Dumping your own bag hurts your community and reputation.</li></ul>
  <h4>Market</h4><ul><li>The <b>hot narrative</b> rotates every 20–50 minutes; coins in it get more attention. Market mood swings between panic and euphoria.</li>
  <li>Speed up the simulation with the speed buttons (or keys 1–5), pause with Space.</li></ul>
  <div class="right"><button class="primary" data-act="closemodal">Let's trade</button></div>`;

// ---------- events ----------
const readNum = id => parseFloat($(id)?.value);
const ACT = {
  nav: el => T.go(el.dataset.v),
  open: el => {
    const id = el.dataset.id;
    if (!id || !S.tokens[id]) return;
    if (el.dataset.tab) U.ttab = el.dataset.tab;
    T.go('token', id);
  },
  speed: el => { const v = +el.dataset.v; if (v === 0) S.paused = !S.paused; else { S.speed = v; S.paused = false; } T.update(); },
  help: () => T.modal(T.helpHTML()),
  closemodal: () => T.modal(null),
  trkmin: () => { const b = $('#trk'); b.classList.toggle('min'); if (b.classList.contains('min')) localStorage.setItem('tano.trk.min', '1'); else localStorage.removeItem('tano.trk.min'); $('#trk-body')._h = undefined; trkLayout(); T.update(); },
  twdeploy: (el, ev) => {
    ev.stopPropagation();
    const tw = (S.tweets || []).find(x => x.id === el.dataset.id);
    const exists = tw && tw.toks.map(id => S.tokens[id]).filter(t => t && t.ticker === T.tickerOf(tw.name)).length;
    let r;
    if (tryDo(() => { r = T.instaDeploy(S, el.dataset.id); })) {
      T.toast(r.won ? `🏆 $${r.tok.ticker} deployed first — the crowd is yours.` : `$${r.tok.ticker} deployed. ${exists ? `$${r.tok.ticker} already existed — ` : ''}${r.rivals} rival deploy${r.rivals === 1 ? '' : 's'}.`, r.won ? 'good' : 'info');
      U.ttab = 'creator'; T.go('token', r.tok.id);
    }
  },
  twlaunch: (el, ev) => {
    ev.stopPropagation();
    const tw = (S.tweets || []).find(x => x.id === el.dataset.id);
    if (!tw) return;
    U.twFrom = tw.id; U.launchImg = tw.img;
    T.go('launch');
    $('#l-name').value = tw.name; $('#l-ticker').value = T.tickerOf(tw.name); $('#l-narr').value = tw.narr; $('#l-desc').value = tw.text;
    const g = $('#l-imgs'); if (g) g.innerHTML = launchImages();
    T.update(true);
    T.toast(`Form filled from the story. ${tw.toks.length} deployer${tw.toks.length === 1 ? ' is' : 's are'} already racing you.`, 'info');
  },
  dmode: el => { U.dmode = el.dataset.v; T.render(); },
  pqb: (el, ev) => { ev.stopPropagation(); const a = S.player.settings.pulseAmt || 0.5; tryDo(() => T.submit(S, el.dataset.id, 'b', a), `Buying ${a} SOL of $${S.tokens[el.dataset.id].ticker}…`); },
  dtab: el => { U.dtab = el.dataset.v; document.querySelectorAll('[data-act="dtab"]').forEach(b => b.classList.toggle('on', b === el)); T.update(true); },
  watch: (el, ev) => {
    ev.stopPropagation();
    const w = S.player.watch, id = el.dataset.id;
    const i = w.indexOf(id); if (i >= 0) w.splice(i, 1); else w.push(id);
    if (U.view === 'token') { const s = $('#tk-star'); if (s) { s.textContent = w.includes(id) ? '★' : '☆'; s.classList.toggle('on', w.includes(id)); } }
    T.update(true);
  },
  tf: el => { U.tf = el.dataset.v; document.querySelectorAll('[data-act="tf"]').forEach(b => b.classList.toggle('on', b === el)); drawTokChart(S.tokens[U.tok]); },
  ttab: el => { U.ttab = el.dataset.v; T.render(); },
  side: el => { U.side = el.dataset.v; T.render(); },
  qb: el => tryDo(() => T.submit(S, U.tok, 'b', +el.dataset.v), `Buying ${el.dataset.v} SOL…`),
  qtbuy: () => { const a = readNum('#qt-buy'); tryDo(() => T.submit(S, U.tok, 'b', a), 'Buy submitted…'); },
  qs: el => { const pos = S.player.pos[U.tok]; if (!pos) return T.toast('You do not hold this token.', 'bad'); tryDo(() => T.submit(S, U.tok, 's', +el.dataset.v >= 100 ? pos.a : pos.a * +el.dataset.v / 100), `Selling ${el.dataset.v}%…`); },
  qtsell: () => { const pct = readNum('#qt-sell'), pos = S.player.pos[U.tok]; if (!pos) return T.toast('You do not hold this token.', 'bad'); if (!(pct > 0 && pct <= 100)) return T.toast('Enter a percentage between 0 and 100.', 'bad'); tryDo(() => T.submit(S, U.tok, 's', pct >= 100 ? pos.a : pos.a * pct / 100), 'Sell submitted…'); },
  sellinit: () => tryDo(() => T.sellInitials(S, U.tok), r => `Selling ${Math.round(r * 100)}% to take out your initials…`),
  cur: el => { S.player.settings.cur = el.dataset.v; document.querySelectorAll('[data-act="cur"]').forEach(b => b.classList.toggle('on', b === el)); T.update(true); },
  qtsettings: () => T.modal(`<h2>Trade settings</h2>${T.tradeSettingsHTML()}<div class="right"><button class="secondary" data-act="closemodal">Cancel</button> <button class="primary" data-act="savesettings" data-close="1">Save</button></div>`),
  psell: (el, ev) => { ev.stopPropagation(); const pos = S.player.pos[el.dataset.id]; if (pos) tryDo(() => T.submit(S, el.dataset.id, 's', pos.a * +el.dataset.v), 'Sell submitted…'); },
  okind: el => { U.okind = el.dataset.v; T.render(); },
  omc: el => {
    const t = S.tokens[U.tok], m = +el.dataset.v;
    const pos = S.player.pos[U.tok];
    const base = U.okind === 'limit' || !pos || !pos.c ? T.mcap(t) : pos.c / pos.a * T.circ(t);
    $('#o-mc').value = Math.round(base * m * S.solUsd);
  },
  addorder: () => {
    const mc = readNum('#o-mc'), a = readNum('#o-amt');
    const o = { tok: U.tok, kind: U.okind, mc, usd: true };
    if (U.okind === 'limit') o.sol = a; else o.pct = a / 100;
    if (U.okind !== 'limit' && !S.player.pos[U.tok]) return T.toast('You need a position to place take-profit or stop-loss orders.', 'bad');
    tryDo(() => T.addOrder(S, o), 'Order added.');
  },
  cancelorder: (el, ev) => { ev.stopPropagation(); T.cancelOrder(S, el.dataset.id); T.update(true); },
  pickimg: el => { U.launchImg = el.dataset.v; document.querySelectorAll('[data-act="pickimg"]').forEach(b => b.classList.toggle('on', b === el)); T.update(); },
  imgall: () => { U.allImgs = !U.allImgs; T.render(); },
  pickav: el => { U.profImg = el.dataset.v; document.querySelectorAll('[data-act="pickav"]').forEach(b => b.classList.toggle('on', b === el)); const a = $('#pr-av'); if (a) a.src = T.imgSrc(U.profImg); },
  callside: el => { U.callSide = el.dataset.v; document.querySelectorAll('[data-act="callside"]').forEach(b => b.classList.toggle('on', b === el)); },
  postcall: () => { const box = $('#call-text'); if (tryDo(() => T.postCall(S, U.tok, box.value, U.callSide || 'bull'), r => `Posted to ~${Math.round(r)} engaged followers.`)) box.value = ''; },
  devtool: el => tryDo(() => T.devTool(S, el.dataset.v)),
  saveprofile: () => {
    let h = ($('#pr-h').value || '').trim().replace(/[^A-Za-z0-9_@]/g, '');
    if (!h.startsWith('@')) h = '@' + h;
    if (h.length < 3 || h.length > 20) return T.toast('Handle must be 2–19 letters, digits or _.', 'bad');
    if (S.kols.some(k => k.h.toLowerCase() === h.toLowerCase())) return T.toast('That handle is taken by another caller.', 'bad');
    const pr = S.player.profile; pr.handle = h; pr.bio = ($('#pr-bio-in').value || '').slice(0, 160); if (U.profImg) pr.img = U.profImg;
    T.toast('Profile saved.', 'good'); T.render();
  },
  route: el => { U.launchRoute = el.dataset.v; document.querySelectorAll('[data-act="route"]').forEach(b => b.classList.toggle('on', b === el)); $('#l-custom').classList.toggle('hidden', U.launchRoute !== 'custom'); $('#l-curve').classList.toggle('hidden', U.launchRoute !== 'curve'); T.update(); },
  launch: () => {
    let tok;
    const ok = tryDo(() => {
      tok = T.launch(S, {
        name: $('#l-name').value, ticker: $('#l-ticker').value, img: U.launchImg, narrative: $('#l-narr').value,
        desc: $('#l-desc').value, route: U.launchRoute, initial: U.launchRoute === 'curve' ? readNum('#l-init') : 0,
        liqSol: readNum('#l-liq'), poolPct: readNum('#l-poolpct'), lp: document.querySelector('input[name="l-lp"]:checked')?.value,
        mint: $('#l-mint').checked, freeze: $('#l-freeze').checked,
      });
    }, 'Your token is live. The market decides what happens next.');
    if (ok) {
      if (U.twFrom) { const r = T.linkLaunch(S, tok, U.twFrom); if (r) T.toast(r.won ? '🏆 You beat the deployers — yours is the coin the crowd is buying.' : `${r.rivals} other deploy${r.rivals === 1 ? '' : 's'} got there first.`, r.won ? 'good' : 'info'); U.twFrom = null; }
      U.ttab = 'creator'; U.launchImg = null; T.go('token', tok.id);
    }
  },
  post: el => tryDo(() => T.creatorPost(S, U.tok, el.dataset.v), r => r.boost > 0.4 ? 'Your post is taking off! 🔥' : 'Posted to your community.'),
  'camp-start': () => tryDo(() => T.startCampaign(S, U.tok, $('#cp-aud').value, readNum('#cp-budget')), 'Campaign started.'),
  'camp-toggle': () => tryDo(() => T.toggleCampaign(S, U.tok)),
  'camp-stop': () => tryDo(() => T.stopCampaign(S, U.tok), 'Campaign stopped.'),
  activity: el => tryDo(() => T.startActivity(S, U.tok, el.dataset.v), 'Activity started.'),
  'bot-start': () => tryDo(() => T.startBot(S, U.tok, readNum('#vb-fund'), readNum('#vb-size'), readNum('#vb-every')), 'Volume bot started.'),
  'bot-stop': () => tryDo(() => T.stopBot(S), r => `Bot stopped. ${T.sol(r)} SOL returned.`),
  answer: () => tryDo(() => T.answerQuestions(S, U.tok), n => `Answered ${n} question${n > 1 ? 's' : ''}.`),
  buycall: () => tryDo(() => T.buyCall(S, U.tok, $('#kol-sel').value), p => `Paid ${T.sol(p)} SOL. The post goes out shortly.`),
  claim: el => tryDo(() => T.claimFees(S, el.dataset.id), r => `Claimed ${T.sol(r)} SOL in creator fees.`),
  pull: () => {
    T.modal(`<h2>Withdraw pool liquidity?</h2><p>You will receive almost all SOL in the pool. The price will collapse, holders will be stuck, and your reputation will drop by 30.</p>
      <div class="right"><button class="secondary" data-act="closemodal">Cancel</button> <button class="sellb" data-act="pullyes">Withdraw</button></div>`);
  },
  pullyes: () => { T.modal(null); tryDo(() => T.pullLiquidity(S, U.tok), r => `Withdrew ${T.sol(r)} SOL.`); },
  savesettings: el => {
    const st = S.player.settings, nv = {};
    for (const k of ['buy', 'sell']) {
      const slip = readNum(`#ts-${k}-slip`), prio = readNum(`#ts-${k}-prio`), bribe = readNum(`#ts-${k}-bribe`);
      if (!(slip >= 1 && slip <= 100)) return T.toast('Slippage must be between 1 and 100%.', 'bad');
      if (!(prio >= 0 && prio <= 0.1) || !(bribe >= 0 && bribe <= 0.1)) return T.toast('Fees must be between 0 and 0.1 SOL.', 'bad');
      nv[k] = { slip: slip / 100, prio, bribe };
    }
    const bp = $('#ts-bp').value.split(/[,\s]+/).map(Number).filter(x => x > 0).slice(0, 4);
    const sp = $('#ts-sp').value.split(/[,\s]+/).map(Number).filter(x => x > 0 && x <= 100).slice(0, 4);
    st.buy = nv.buy; st.sell = nv.sell;
    if (bp.length) st.buyPresets = bp;
    if (sp.length) st.sellPresets = sp;
    if (el.dataset.close) T.modal(null);
    T.toast('Settings saved.', 'good');
    if (U.view === 'token') T.render();
  },
  export: () => T.exportSave(),
  reset: () => T.modal(`<h2>Start a new run?</h2><p>Your current run will be replaced with a fresh market and 10 SOL. Export your save first if you want to keep it.</p>
      <div class="right"><button class="secondary" data-act="closemodal">Cancel</button> <button class="sellb" data-act="resetyes">Start new run</button></div>`),
  resetyes: () => { T.modal(null); T.newRun(); },
};

// shrink an uploaded picture to a small square JPEG so it fits in the save
T.readImage = (file, cb) => {
  if (!file.type.startsWith('image/')) return T.toast('Choose an image file.', 'bad');
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 160;
      const s = Math.min(im.width, im.height);
      c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 160, 160);
      cb(c.toDataURL('image/jpeg', 0.82));
    };
    im.onerror = () => T.toast('This image could not be opened.', 'bad');
    im.src = r.result;
  };
  r.readAsDataURL(file);
};

T.bindEvents = () => {
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) { if (ev.target.id === 'modal') T.modal(null); return; }
    const fn = ACT[el.dataset.act];
    if (fn) fn(el, ev);
  });
  document.addEventListener('input', ev => {
    if (ev.target.id === 'search') { U.search = ev.target.value; T.update(true); }
    if (ev.target.id === 'deploy-amt' && +ev.target.value >= 0 && ev.target.value !== '') { S.player.settings.deployBuy = +ev.target.value; $('#trk-body')._h = undefined; }
    if (ev.target.id === 'pulse-amt' && +ev.target.value > 0) { S.player.settings.pulseAmt = Math.round(+ev.target.value * 1000) / 1000; T.update(true); }
    else if (U.view === 'token' || U.view === 'launch') T.update();
  });
  document.addEventListener('change', ev => {
    if (ev.target.id === 's-import' && ev.target.files[0]) T.importSave(ev.target.files[0]);
    if (ev.target.id === 'l-upload' && ev.target.files[0]) T.readImage(ev.target.files[0], url => { U.launchImg = url; T.render(); });
    if (ev.target.id === 'pr-upload' && ev.target.files[0]) T.readImage(ev.target.files[0], url => { U.profImg = url; const a = $('#pr-av'); if (a) a.src = url; T.toast('Picture ready. Save your profile to apply it.', 'info'); });
    if (ev.target.id === 'l-narr' && !U.allImgs) { U.launchImg = null; const g = $('#l-imgs'); if (g) g.innerHTML = launchImages(); T.update(); }
  });
  document.addEventListener('mousemove', ev => {
    if (ev.target.id !== 'chart') { if (U.hover) { U.hover = null; if (U.view === 'token') drawTokChart(S.tokens[U.tok]); } return; }
    const r = ev.target.getBoundingClientRect();
    U.hover = { x: ev.clientX - r.left, y: ev.clientY - r.top };
    drawTokChart(S.tokens[U.tok]);
  });
  document.addEventListener('wheel', ev => {
    if (ev.target.id !== 'chart') return;
    ev.preventDefault();
    U.zoom = T.clamp(U.zoom * (ev.deltaY > 0 ? 0.85 : 1.18), 3, 30);
    drawTokChart(S.tokens[U.tok]);
  }, { passive: false });
  document.addEventListener('keydown', ev => {
    if (ev.target.matches('input, textarea, select')) { if (ev.key === 'Enter' && ev.target.id === 'qt-buy') ACT.qtbuy(); if (ev.key === 'Enter' && ev.target.id === 'qt-sell') ACT.qtsell(); return; }
    if (ev.key === ' ') { ev.preventDefault(); S.paused = !S.paused; T.update(); }
    else if ('12345'.includes(ev.key) && ev.key.length === 1) { S.speed = [1, 2, 5, 10, 25][+ev.key - 1]; S.paused = false; T.update(); }
    else if (ev.key === 'Escape') T.modal(null);
  });
  window.addEventListener('resize', () => { if (U.view === 'token') drawTokChart(S.tokens[U.tok]); });
};
