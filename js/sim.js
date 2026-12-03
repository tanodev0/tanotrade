'use strict';
// ---------- simulated traders, launches, hype, rugs ----------
T.TYPES = {
  sniper:  { n: 30,  bank: [0.5, 5],   rate: 0.04,  size: [0.05, 0.20], tp: [1.4, 3],    sl: 0.55, hold: [20, 150],    max: 1.2, pref: 'new',     label: 'Early buyer' },
  degen:   { n: 230, bank: [0.3, 4],   rate: 0.04,  size: [0.15, 0.50], tp: [1.5, 5],    sl: 0.50, hold: [60, 900],    max: 2, pref: 'hot',     label: 'Retail' },
  paper:   { n: 80,  bank: [1, 10],    rate: 0.04,  size: [0.10, 0.30], tp: [1.15, 1.6], sl: 0.80, hold: [20, 200],    max: 2, pref: 'hot',     label: 'Scalper' },
  diamond: { n: 40,  bank: [2, 25],    rate: 0.01,  size: [0.10, 0.30], tp: [4, 20],     sl: 0.20, hold: [900, 7200],  max: 5, pref: 'quality', label: 'Holder' },
  whale:   { n: 24,  bank: [80, 900],  rate: 0.005, size: [0.03, 0.12], tp: [1.8, 6],    sl: 0.6,  hold: [300, 3600],  max: 150, pref: 'big',    label: 'Whale' },
  bot:     { n: 16,  bank: [2, 10],    rate: 0.2,   size: [0.01, 0.05], tp: [1.03, 1.1], sl: 0.93, hold: [5, 40],      max: 0.3, pref: 'volume',  label: 'Bot' },
};

T.newState = () => {
  const S = {
    v: 1, seq: 0, time: 9 * 3600, start: 9 * 3600, speed: 1, paused: false,
    tokens: {}, order: [], npcs: [], news: [], globalVol: 0,
    sentiment: 1, hotNarr: T.pick(T.NARR_KEYS), narrUntil: 9 * 3600 + T.rnd(1200, 2400),
    nextLaunch: 0, lastPrune: 0,
    player: null,
  };
  let i = 0;
  for (const [type, cfg] of Object.entries(T.TYPES)) {
    for (let k = 0; k < cfg.n; k++) {
      S.npcs.push({ id: 'n' + (i++), type, sol: T.rnd(...cfg.bank), pos: {} });
    }
  }
  T.initPlayer(S);
  T.initCommunity(S);
  // seed a market that already has some history
  const t0 = S.time;
  S.time -= 1800;
  for (let k = 0; k < 1800 * 4; k++) T.step(S, 0.25, true);
  S.time = t0; // keep clock tidy; candles were stamped in the past which is fine
  for (const id of S.order) { const t = S.tokens[id]; t.created = Math.min(t.created, S.time); }
  S.news = S.news.slice(-12);
  S.player.nw = []; S.player.lastNW = S.time - 15;
  T.news(S, `🌅 Market open. Hot narrative: ${T.NARRATIVES[S.hotNarr].label}.`, null, 'info');
  return S;
};

// deterministic pseudo-address for any wallet id
const addrCache = new Map();
T.waddr = id => {
  if (id === 'you') return T.youAddr || 'You';
  let a = addrCache.get(id);
  if (a) return a;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  const B = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  a = '';
  for (let i = 0; i < 8; i++) { h = Math.imul(h ^ (h >>> 13), 1274126177); a += B[(h >>> 0) % 58]; }
  a = a.slice(0, 4) + '…' + a.slice(4);
  addrCache.set(id, a);
  return a;
};
T.walletLabel = (S, tok, id) => {
  if (id === 'you') return 'You';
  if (id === 'bot') return 'Your volume bot';
  if (id.startsWith('d:')) return 'Creator';
  if (id.startsWith('b:')) return 'Bundle';
  if (id === 'mev') return 'MEV bot';
  if (id.startsWith('k:')) { const k = S.kols && S.kols.find(x => 'k:' + x.id === id); return k ? 'Caller ' + k.h : 'Caller'; }
  const n = S.npcIndex && S.npcIndex[id];
  if (n) {
    if (n.type === 'whale') return 'Whale';
    if (n.type === 'sniper') return 'Sniper';
    if (n.type === 'bot') return 'Bot';
  }
  return '';
};

// ---------- launches ----------
// how far attention can carry a coin: a heavy-tailed "ceiling" in market cap.
// most coins stall at a few $K, a few reach six figures, rare ones run to millions.
const SCAM = { hard: 1, pull: 1, mint: 1, honeypot: 1 };
T.assignCap = (S, tok, mul = 1) => {
  const usd = S.solUsd || 155;
  const x0 = SCAM[tok.rug] ? 2000 : 2000 * (0.6 + (tok.vir || 0.1) * 4);
  const capUsd = Math.min(2e8, 4500 + x0 / Math.pow(Math.max(1e-6, Math.random()), SCAM[tok.rug] ? 0.6 : 1.05));
  tok.cap = capUsd * mul / usd;
};
// demand multiplier: lots of room under the ceiling = eager buyers; above it buyers vanish
T.room = (S, tok) => {
  if (tok.cap === undefined) T.assignCap(S, tok);
  const eff = tok.cap * (1 + Math.min(2, tok.boost) * 0.8 + Math.min(tok.members, 2000) / 800);
  const r = eff / Math.max(1e-9, T.mcap(tok));
  return r >= 1 ? Math.min(3, 0.7 + 0.45 * Math.log2(r)) : 0.7 * r * r;
};
// largest single buy an NPC makes: a slice of the pool, so trades don't teleport price
const liqCap = tok => Math.max(0.3, (tok.stage === 'curve' ? tok.vSol : tok.pSol) * 0.18);

T.npcLaunch = (S, over) => {
  const narrative = over ? over.narrative : Math.random() < 0.35 ? S.hotNarr : T.pick(T.NARR_KEYS);
  const g = T.genToken(narrative);
  let vir = Math.min(1, T.logn(-2.1, 0.9));
  const custom = Math.random() < 0.12;
  let rug, perms = null;
  if (custom) {
    perms = { lp: Math.random() < 0.5 ? 'creator' : 'locked', mint: Math.random() < 0.3, freeze: Math.random() < 0.2 };
    if (perms.lp === 'creator' && Math.random() < 0.6) rug = 'pull';
    else if (perms.mint && Math.random() < 0.6) rug = 'mint';
    else if (perms.freeze && Math.random() < 0.7) rug = 'honeypot';
    else rug = Math.random() < 0.4 ? 'soft' : 'none';
  } else {
    const r = Math.random();
    rug = r < 0.27 ? 'hard' : r < 0.6 ? 'soft' : 'none';
  }
  if (rug === 'hard' || rug === 'pull' || rug === 'mint' || rug === 'honeypot') vir *= 0.6;
  const o = { ...g, narrative, creator: 'd', vir, rug, route: custom ? 'custom' : 'curve', perms,
    hype: 0.15 + vir, rugAt: S.time + T.rnd(30, 260) * (custom ? 3 : 1) };
  if (custom) { o.liqSol = T.rnd(5, 40); o.liqTok = 800e6; }
  if (over) { // a launch riding a viral post: same story, many deployers racing
    Object.assign(o, over.tok);
    if (over.vir) { o.vir = Math.max(o.vir, over.vir); o.hype = 0.15 + o.vir; }
    if (over.rug) o.rug = over.rug;
  }
  const tok = T.newToken(S, o);
  T.assignCap(S, tok, over && over.capMul);
  if (over && over.tw) tok.tw = over.tw;
  tok.creator = 'd:' + tok.id;
  const dev = tok.creator;
  if (custom) {
    tok.h[dev] = 200e6;
    tok.dev0 = 200e6;
  } else {
    const devSol = rug === 'hard' ? T.rnd(1, 3) : rug === 'soft' ? T.rnd(0.4, 2) : T.rnd(0, 0.8);
    if (devSol > 0.05) T.execBuy(S, tok, dev, devSol);
    tok.dev0 = tok.h[dev] || 0;
    const nb = rug === 'hard' ? T.ri(3, 8) : rug === 'soft' ? T.ri(0, 3) : 0;
    for (let i = 0; i < nb; i++) {
      const b = 'b:' + tok.id + ':' + i;
      T.execBuy(S, tok, b, T.rnd(0.3, 1.8));
      tok.bundles.push(b);
    }
  }
  tok.mc0 = T.mcap(tok);
  if (Math.random() < 0.5) T.post(S, tok, dev, T.pick(['gm frens', 'just launched, lets ride', 'community takeover welcome', 'no presale, fair launch', 'this one is different']));
};

// ---------- rug / dev behaviour ----------
const devDump = (S, tok, frac, why) => {
  const dev = tok.creator;
  const amt = (tok.h[dev] || 0) * frac;
  if (amt > 1) T.execSell(S, tok, dev, amt);
  if (frac >= 1) for (const b of tok.bundles) if (tok.h[b]) T.execSell(S, tok, b, tok.h[b]);
  if (!tok.devSold) {
    tok.devSold = true; tok.devSoldAt = S.time;
    T.post(S, tok, null, T.chat('rug'));
    if (why) T.news(S, typeof why === 'function' ? why() : why, tok.id, 'bad');
  }
};

const devStep = (S, tok, dt, age, mc) => {
  if (tok.creator === 'you' || tok.status !== 'live') return;
  const r = tok.rug;
  if (r === 'hard' && !tok.devSold && (S.time >= tok.rugAt || mc >= tok.mc0 * 2.6)) {
    devDump(S, tok, 1, () => `🪤 $${tok.ticker} creator and bundled wallets dumped (-${Math.round((1 - T.mcap(tok) / tok.ath) * 100)}% from ATH)`);
  } else if (r === 'soft' && !tok.softDone && mc >= tok.mc0 * T.rnd(2.5, 4)) {
    tok.softDone = true; devDump(S, tok, T.rnd(0.4, 0.7), null);
  } else if (r === 'soft' && tok.softDone && T.chance(0.004 * dt)) {
    devDump(S, tok, 1, null);
  } else if (r === 'none' && age > 2400 && T.chance(0.0006 * dt) && (tok.h[tok.creator] || 0) > 1) {
    const dev = tok.creator; T.execSell(S, tok, dev, tok.h[dev] * 0.25);
  } else if (r === 'pull' && !tok.lpPulled && S.time >= tok.rugAt) {
    tok.lpPulled = true; tok.devSold = true; tok.devSoldAt = S.time;
    const taken = tok.pSol * 0.985;
    tok.pSol -= taken;
    T.candle(tok, S.time, T.mcap(tok), 0);
    T.post(S, tok, 'sys', `⚠️ Creator withdrew ${T.sol(taken)} SOL of pool liquidity.`);
    T.post(S, tok, null, T.chat('rug'));
    T.news(S, `🫗 $${tok.ticker} liquidity was pulled by its creator`, tok.id, 'bad');
  } else if (r === 'mint' && !tok.devSold && S.time >= tok.rugAt) {
    const m = 2e9; tok.minted += m; tok.h[tok.creator] = (tok.h[tok.creator] || 0) + m;
    T.post(S, tok, 'sys', `⚠️ Creator minted ${T.num(m)} new tokens.`);
    devDump(S, tok, 1, `🖨️ $${tok.ticker} creator minted new supply and sold it`);
  } else if (r === 'honeypot' && !tok.frozen && S.time >= tok.rugAt) {
    tok.frozen = true;
    T.post(S, tok, 'sys', '⚠️ Transfers frozen for non-creator wallets.');
    T.news(S, `🧊 $${tok.ticker} froze holder transfers — sells are blocked`, tok.id, 'bad');
  } else if (r === 'honeypot' && tok.frozen && !tok.devSold && S.time >= tok.rugAt + 40) {
    devDump(S, tok, 1, null);
  }
};

T.canSell = (tok, who) => !(tok.frozen && who !== tok.creator);

// ---------- weights ----------
const W = {
  new: (t, age) => age < 90 ? Math.exp(-age / 30) * (0.5 + t.hype) : 0,
  hot: (t, age, m) => age > 15 ? Math.pow(t.hype, 2.5) * (1 + T.clamp(m, 0, 2)) : 0,
  quality: (t, age) => age > 300 ? t.hype * (0.3 + t.vir) : 0,
  // whales chase coins that are already big and moving
  big: (t, age, m, mc) => mc > 150 && m > -0.15 ? t.hype * Math.sqrt(mc / 150) * (1 + T.clamp(m, 0, 2)) : 0,
  volume: (t, age, m, mc, v) => v > 0.5 ? t.hype + 0.1 : 0,
};
const SKIP = { new: 0.8, hot: 4, quality: 1.5, big: 3, volume: 1 };

const fill = (S, n, tok, sol) => {
  const cfg = T.TYPES[n.type];
  const q = T.execBuy(S, tok, n.id, sol);
  if (!q) return null;
  n.sol -= q.solUsed + C.TX_FEE;
  const ex = n.pos[tok.id];
  if (ex) { ex.a += q.tok; ex.c += q.solUsed; }
  else n.pos[tok.id] = { a: q.tok, c: q.solUsed, t: S.time, tp: T.rnd(...cfg.tp), hold: T.rnd(...cfg.hold) };
  if (n.type === 'whale' && q.solUsed >= 60) {
    T.news(S, `🐋 Whale ${T.waddr(n.id)} bought ${T.sol(q.solUsed, 0)} SOL of $${tok.ticker} at ${T.usd(T.mcap(tok) * S.solUsd)} MC`, tok.id, 'info');
    if (q.solUsed >= 100 && T.tweet) T.tweet(S, { kind: 'whale', acc: 'whales', text: `🐋 ${T.sol(q.solUsed, 0)} SOL buy on $${tok.ticker} at ${T.usd(T.mcap(tok) * S.solUsd)} MC`, tok: tok.id });
    T.post(S, tok, null, T.pick(['🐋 whale just entered', 'huge buy wtf', 'someone knows something', 'whale aping, we are so back']));
  }
  return q;
};

T.npcBuy = (S, n, tok, mult = 1) => {
  const cfg = T.TYPES[n.type];
  const sol = Math.max(0.01, Math.min(cfg.max, liqCap(tok), n.sol * T.rnd(...cfg.size) * mult));
  if (sol > n.sol - C.TX_FEE) return null;
  return fill(S, n, tok, sol);
};

// a buyer from outside the simulated wallets (new money following attention).
// the wallet is topped up first, so this brings fresh SOL into the market.
const byType = S => {
  if (!S._byType) { S._byType = {}; for (const n of S.npcs) (S._byType[n.type] = S._byType[n.type] || []).push(n); }
  return S._byType;
};
T.outsideBuy = (S, tok, sol, types) => {
  if (tok.status !== 'live' || tok.frozen || tok.lpPulled) return null;
  sol = Math.max(0.02, Math.min(sol, liqCap(tok) * 1.4));
  types = types || (sol >= 20 ? ['whale'] : sol >= 4 ? ['whale', 'diamond', 'degen'] : ['degen', 'degen', 'paper', 'sniper', 'diamond']);
  const pool = byType(S)[T.pick(types)];
  let n = null;
  for (let i = 0; i < 6 && !n; i++) { const c = T.pick(pool); if (!c.pos[tok.id]) n = c; }
  if (!n) return null;
  const need = sol + 0.01 - n.sol;
  if (need > 0) { n.sol += need; S.injected = (S.injected || 0) + need; }
  return fill(S, n, tok, sol);
};

// market cap milestones bring a wave of new eyes (and some profit taking)
const MILESTONES = [1e5, 2.5e5, 5e5, 1e6, 2.5e6, 5e6, 1e7, 2.5e7, 5e7, 1e8];
const milestone = (S, tok, quiet) => {
  const usd = T.mcap(tok) * S.solUsd;
  tok.ms = tok.ms || 0;
  while (tok.ms < MILESTONES.length && usd >= MILESTONES[tok.ms]) {
    const m = MILESTONES[tok.ms++];
    tok.boost += 0.25;
    tok.members += 40;
    if (Math.random() < 0.45) tok.cap *= T.rnd(1.2, 1.8); // breaking out pulls in a new crowd
    if (!quiet) T.news(S, `🚀 $${tok.ticker} just crossed ${T.usd(m)} market cap`, tok.id, 'good');
    if (T.onMilestone) T.onMilestone(S, tok, m, quiet);
  }
};

// ---------- the main tick ----------
T.step = (S, dt, quiet) => {
  S.time += dt;
  if (!S.npcIndex) { S.npcIndex = {}; for (const n of S.npcs) S.npcIndex[n.id] = n; }

  // macro: sentiment + narrative
  S.sentiment += (1 - S.sentiment) * 0.002 * dt + T.gauss() * 0.01 * Math.sqrt(dt);
  S.sentiment = T.clamp(S.sentiment, 0.45, 1.7);
  if (S.time >= S.narrUntil) {
    const old = S.hotNarr;
    while (S.hotNarr === old) S.hotNarr = T.pick(T.NARR_KEYS);
    S.narrUntil = S.time + T.rnd(1200, 3000);
    T.news(S, `🔥 Narrative shift: ${T.NARRATIVES[S.hotNarr].label} coins are getting attention`, null, 'info');
  }

  // launches
  let live = 0;
  for (const id of S.order) if (S.tokens[id].status === 'live') live++;
  if (S.time >= S.nextLaunch) {
    if (live < 110) T.npcLaunch(S);
    S.nextLaunch = S.time + T.rnd(10, 40) / S.sentiment;
  }

  // tokens
  const act = [], wts = { new: [], hot: [], quality: [], big: [], volume: [] };
  for (const id of S.order) {
    const tok = S.tokens[id];
    const age = S.time - tok.created;
    const mc = T.mcap(tok);
    if (tok.status === 'live') {
      const m1 = T.change(tok, 60);
      const m5 = T.change(tok, 300);
      tok.m5 = m5;
      const v1 = T.volWin(tok, 60);
      // hype dynamics
      const life = 240 + tok.vir * 2400 + (tok.gradAt ? 3600 : 0) + Math.min(tok.members, 3000);
      const ageF = Math.exp(-age / life);
      const narr = tok.narrative === S.hotNarr ? 1.5 : 1;
      const room = T.room(S, tok);
      // big coins show up on every trending list, which keeps attention on them
      const vis = 0.22 * Math.log10(Math.max(1, mc / 300));
      let target = (0.15 + tok.vir * 1.2) * ageF * narr + T.clamp(m1, -0.6, 1.5) * 0.2 + tok.boost + tok.members / 1500 + vis + (tok.att || 0);
      target *= 0.55 + 0.3 * Math.min(1.5, room);
      if (tok.devSold) target *= tok.cto ? 0.7 : tok.creator === 'you' ? 0.35 : 0.15;
      if (tok.ath > 0 && mc / tok.ath < 0.3) target *= 0.5;
      if (tok.lpPulled || tok.frozen) target = 0;
      tok.hype += (target - tok.hype) * Math.min(1, 0.08 * dt) + T.gauss() * 0.02 * Math.sqrt(dt);
      tok.hype = T.clamp(tok.hype, 0, 3);
      tok.boost *= Math.exp(-dt / 90);
      if (tok.att) tok.att *= Math.exp(-dt / 1500); // lasting attention from a story or a known creator
      tok.members = Math.max(0, tok.members + (tok.hype * 0.04 - tok.members * 0.0004 * (tok.devSold ? 4 : 1)) * dt);
      if (tok.creator !== 'you' && T.chance(tok.vir * 0.0012 * dt * ageF)) {
        tok.boost += T.rnd(0.4, 1.2);
        const who = T.pick(['a large account', 'a meme page', 'a streamer', 'a known trader', 'a news bot']);
        T.post(S, tok, 'sys', `📣 ${who} posted about $${tok.ticker}.`);
        if (!quiet) T.news(S, `📣 ${who} is talking about $${tok.ticker}`, tok.id, 'info');
      }
      devStep(S, tok, dt, age, mc);
      // new money arrives where attention is: size grows with the coin (bigger caps, bigger tickets)
      if (age > 15 && !tok.frozen && !tok.lpPulled) {
        const lam = 0.04 * tok.hype * tok.hype * room * S.sentiment * narr * (tok.devSold ? (tok.cto ? 0.5 : 0.15) : 1) * (m5 < -0.35 ? 0.3 : 1);
        if (T.chance(Math.min(0.8, lam * dt))) T.outsideBuy(S, tok, (0.12 + mc * 0.003 * Math.min(2, room)) * T.logn(0, 0.9));
      }
      milestone(S, tok, quiet);
      // chatter
      if (T.chance(Math.min(0.5, tok.hype * 0.03 + Math.abs(tok.flow || 0) * 0.004) * dt)) T.holderChat(S, tok, m1);
      tok.flow = (tok.flow || 0) * Math.exp(-dt / 20);
      // keep candles continuous
      T.candle(tok, S.time, mc, 0);
      // death
      // coins fade slowly: a quiet chart is not a dead one. migrated coins hang around much longer.
      const idle = S.time - tok.lastTrade;
      const dead = tok.stage === 'pool'
        ? tok.pSol < 0.5 || (idle > 1500 && tok.hype < 0.06) || (tok.lpPulled && idle > 120)
        : (age > 600 && idle > 360 && tok.hype < 0.1) || (age > 2400 && idle > 150 && tok.hype < 0.03) || ((tok.frozen) && age > 900);
      if (dead) {
        tok.status = 'dead'; tok.deadAt = S.time;
      } else {
        act.push(tok);
        const narrW = tok.narrative === S.hotNarr ? 1.3 : 1;
        const herd = T.clamp(1 + (tok.flow || 0) / 8, 0.25, 3);
        const pen = herd * room * (tok.cto ? 0.6 : tok.devSold ? 0.15 : 1) * (tok.frozen || tok.lpPulled ? 0 : 1) * narrW;
        for (const k in W) wts[k].push(W[k](tok, age, m5, mc, v1) * pen);
      }
    } else if (tok.creator === 'you' && T.chance(0.002 * dt) && (tok.boost > 0.3 || tok.members > 40)) {
      tok.status = 'live'; // a creator can revive their own coin
    }
  }

  // npcs — money supply regulator keeps the economy near its target size
  if (!S.flowIn || S.time - (S.flowT || 0) > 10) {
    S.flowT = S.time;
    let tot = 0; for (const n of S.npcs) tot += n.sol;
    S.npcSol = tot;
    const goal = S.moneyGoal || (S.moneyGoal = Object.values(T.TYPES).reduce((a, c) => a + c.n * (c.bank[0] + c.bank[1]) / 2, 0) * 0.8);
    S.flowIn = T.clamp(goal / Math.max(tot, 1), 0.3, 6);
    if (tot < goal) { // new money arrives in a few random wallets
      const inj = (goal - tot) * 0.04;
      for (let k = 0; k < 8; k++) T.pick(S.npcs).sol += inj / 8;
    }
  }
  const sum = {};
  for (const k in wts) sum[k] = wts[k].reduce((a, b) => a + b, 0);
  for (const n of S.npcs) {
    const cfg = T.TYPES[n.type];
    // exits
    for (const tid in n.pos) {
      const p = n.pos[tid];
      const tok = S.tokens[tid];
      if (!tok || !tok.h[n.id]) { delete n.pos[tid]; continue; }
      const val = T.px(tok) * p.a;
      if (val < 0.0005 && S.time - p.t > 60) { delete n.pos[tid]; continue; }
      const mult = val / p.c;
      const held = S.time - p.t;
      let pr = 0;
      if (mult >= p.tp) {
        // in a strong trend, greed wins: many holders move their target up instead of selling
        if ((tok.m5 || 0) > 0.25 && n.type !== 'paper' && n.type !== 'bot' && Math.random() < 0.6) p.tp *= T.rnd(1.3, 1.8);
        else pr = 0.5;
      }
      else if (mult <= cfg.sl) pr = 0.2;
      else if (held > p.hold) pr = mult < 1 ? 0.008 : 0.03; // holders cling to losing bags
      if ((tok.flow || 0) < -6 && n.type !== 'diamond') pr = Math.max(pr, mult < 1 ? 0.06 : 0.12); // panic cascades
      if (tok.devSold && n.type !== 'diamond' && S.time - tok.devSoldAt < 90) pr = Math.max(pr, 0.25);
      if (tok.status === 'dead') pr = Math.max(pr, 0.01);
      if (pr && T.chance(pr * dt) && T.canSell(tok, n.id)) {
        const partial = (n.type === 'diamond' || n.type === 'whale') && mult >= p.tp;
        const amt = partial ? p.a * 0.5 : p.a;
        const q = T.execSell(S, tok, n.id, amt);
        if (q) {
          n.sol += q.sol - C.TX_FEE;
          if (partial) { p.a -= amt; p.c *= 0.5; p.tp *= 1.6; }
          else delete n.pos[tid];
        }
      }
    }
    // entries
    if (n.sol > 0.02 && act.length && T.chance(cfg.rate * dt * S.sentiment)) {
      const arr = wts[cfg.pref];
      let r = Math.random() * (sum[cfg.pref] + SKIP[cfg.pref]);
      let pick = -1;
      for (let i = 0; i < arr.length; i++) { r -= arr[i]; if (r <= 0) { pick = i; break; } }
      if (pick >= 0) {
        const tok = act[pick];
        const existing = n.pos[tok.id];
        if (!existing || n.type === 'whale' || n.type === 'bot') {
          T.npcBuy(S, n, tok);
        }
      }
    }
    // fresh money for busted wallets
    if (n.sol < 0.1 && T.chance(0.01 * S.flowIn * dt)) n.sol += T.rnd(...cfg.bank);
    else if (n.sol > cfg.bank[1] * 3 && T.chance(0.003 / S.flowIn * dt)) n.sol = T.rnd(...cfg.bank); // cash out winnings
  }

  if (T.communityStep) T.communityStep(S, dt, quiet);
  if (T.feedStep) T.feedStep(S, dt, quiet);
  if (T.playerStep) T.playerStep(S, dt, quiet);

  // prune dead tokens nobody cares about
  if (S.time - S.lastPrune > 30) {
    S.lastPrune = S.time;
    const keep = [];
    for (const id of S.order) {
      const tok = S.tokens[id];
      if (tok.status === 'dead' && S.time - tok.deadAt > 1800 && !T.playerInvolved(S, tok)) {
        delete S.tokens[id];
      } else keep.push(id);
    }
    S.order = keep;
  }
};
