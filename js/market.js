'use strict';
// ---------- market math: bonding curve + constant-product pools ----------
const C = T.CFG = {
  SUPPLY: 1e9,
  V_SOL0: 30,            // virtual SOL reserve at launch
  V_TOK0: 1.073e9,       // virtual token reserve at launch
  CURVE_TOK: 793.1e6,    // tokens sold through the curve before graduation
  GRAD_FEE: 2,           // SOL taken by the launchpad at migration
  FEE_CURVE: 0.0095, CR_CURVE: 0.001,             // protocol / creator fee on curve
  FEE_POOL: 0.0005, LP_POOL: 0.0025, CR_POOL: 0.0005, // protocol / LP / creator fee on pools
  TX_FEE: 0.000005,
  LAUNCH_COST: 0.02,
  C5: 5, C60: 60, C5_MAX: 720, C60_MAX: 1440,
  TRADES_MAX: 80, FEED_MAX: 60,
};

T.newToken = (S, o) => {
  const id = 't' + (++S.seq);
  const tok = {
    id, name: o.name, ticker: o.ticker, emoji: o.emoji, img: o.img, hue: o.hue ?? T.ri(0, 359), desc: o.desc || '',
    narrative: o.narrative, creator: o.creator, addr: T.addr('tano'),
    created: S.time, route: o.route || 'curve', stage: o.route === 'custom' ? 'pool' : 'curve',
    vSol: C.V_SOL0, vTok: C.V_TOK0, realSol: 0, sold: 0,
    pSol: 0, pTok: 0, perms: o.perms || null, lpPulled: false, minted: 0,
    h: {}, c5: [], c60: [], trades: [], feed: [],
    hype: o.hype ?? 0.3, vir: o.vir ?? 0.2, members: o.members ?? 0,
    rug: o.rug || 'none', rugAt: o.rugAt || 0, bundles: [], devSold: false, devSoldAt: 0,
    ath: 0, athT: S.time, vol: 0, buys: 0, sells: 0, lastTrade: S.time,
    creatorFees: 0, creatorEarned: 0, status: 'live', deadAt: 0, gradAt: 0,
    campaign: null, boost: 0, early: {}, posts: 0, lastPost: -999, acts: {}, dev0: 0,
  };
  if (tok.route === 'custom') {
    tok.pSol = o.liqSol; tok.pTok = o.liqTok;
  }
  tok.ath = T.mcap(tok);
  S.tokens[id] = tok;
  S.order.push(id);
  T.candle(tok, S.time, tok.ath, 0);
  return tok;
};

T.price = T.price; // (formatter lives in util)
T.px = tok => tok.stage === 'curve' ? tok.vSol / tok.vTok : (tok.pTok > 0 ? tok.pSol / tok.pTok : 0);
T.mcap = tok => T.px(tok) * (C.SUPPLY + tok.minted);
T.curveProgress = tok => tok.stage === 'curve' ? T.clamp(tok.sold / C.CURVE_TOK, 0, 1) : 1;
T.liquidity = tok => tok.stage === 'curve' ? tok.realSol : tok.pSol;

// quote a buy of `sol` (gross, before fees). returns {tok, solUsed, fee, cfee}
T.quoteBuy = (tok, sol) => {
  if (!(sol > 0)) return null;
  const curve = tok.stage === 'curve';
  const feeR = curve ? C.FEE_CURVE : C.FEE_POOL + C.LP_POOL;
  const crR = curve ? C.CR_CURVE : C.CR_POOL;
  let net = sol / (1 + feeR + crR);
  let out;
  if (curve) {
    const remain = C.CURVE_TOK - tok.sold;
    out = tok.vTok - (tok.vSol * tok.vTok) / (tok.vSol + net);
    if (out > remain) { // partial fill up to graduation
      out = remain;
      net = (tok.vSol * tok.vTok) / (tok.vTok - remain) - tok.vSol;
    }
  } else {
    if (tok.pSol <= 0 || tok.pTok <= 0) return null;
    out = tok.pTok - (tok.pSol * tok.pTok) / (tok.pSol + net);
  }
  if (!(out > 0)) return null;
  return { tok: out, solUsed: net * (1 + feeR + crR), net, fee: net * feeR, cfee: net * crR, lp: curve ? 0 : net * C.LP_POOL };
};

// quote a sell of `amt` tokens. returns {sol (net to seller), fee, cfee}
T.quoteSell = (tok, amt) => {
  if (!(amt > 0)) return null;
  const curve = tok.stage === 'curve';
  let gross;
  if (curve) {
    gross = tok.vSol - (tok.vSol * tok.vTok) / (tok.vTok + amt);
    gross = Math.min(gross, tok.realSol);
  } else {
    if (tok.pSol <= 0 || tok.pTok <= 0) return null;
    gross = tok.pSol - (tok.pSol * tok.pTok) / (tok.pTok + amt);
  }
  if (!(gross > 0)) return null;
  const feeR = curve ? C.FEE_CURVE : C.FEE_POOL + C.LP_POOL;
  const crR = curve ? C.CR_CURVE : C.CR_POOL;
  return { sol: gross * (1 - feeR - crR), gross, fee: gross * feeR, cfee: gross * crR, lp: curve ? 0 : gross * C.LP_POOL };
};

// execute. `who` is a wallet id. SOL bookkeeping is the caller's job.
T.execBuy = (S, tok, who, sol) => {
  const q = T.quoteBuy(tok, sol);
  if (!q) return null;
  if (tok.stage === 'curve') {
    tok.vSol += q.net; tok.vTok -= q.tok; tok.realSol += q.net; tok.sold += q.tok;
  } else {
    tok.pSol += q.net + q.lp; tok.pTok -= q.tok;
  }
  tok.h[who] = (tok.h[who] || 0) + q.tok;
  T.afterTrade(S, tok, who, 'b', q.solUsed, q.tok, q.cfee);
  if (tok.stage === 'curve' && tok.sold >= C.CURVE_TOK - 1) T.graduate(S, tok);
  return q;
};

T.execSell = (S, tok, who, amt) => {
  amt = Math.min(amt, tok.h[who] || 0);
  const q = T.quoteSell(tok, amt);
  if (!q) return null;
  if (tok.stage === 'curve') {
    tok.vSol -= q.gross; tok.vTok += amt; tok.realSol -= q.gross; tok.sold -= amt;
    if (tok.realSol < 0) tok.realSol = 0;
  } else {
    tok.pSol -= q.gross - q.lp; tok.pTok += amt;
  }
  tok.h[who] -= amt;
  if (tok.h[who] < 1) delete tok.h[who];
  T.afterTrade(S, tok, who, 's', q.sol, amt, q.cfee);
  return q;
};

T.afterTrade = (S, tok, who, side, sol, amt, cfee) => {
  const mc = T.mcap(tok);
  tok.vol += sol;
  if (side === 'b') { tok.buys++; if (S.time - tok.created < 30 && !tok.early[who]) tok.early[who] = 1; } else tok.sells++;
  tok.lastTrade = S.time;
  if (mc > tok.ath) { tok.ath = mc; tok.athT = S.time; }
  if (tok.creator === 'you') { tok.creatorFees += cfee; tok.creatorEarned += cfee; }
  tok.trades.push({ t: S.time, w: who, s: side, sol, a: amt, mc });
  if (tok.trades.length > C.TRADES_MAX) tok.trades.splice(0, tok.trades.length - C.TRADES_MAX);
  T.candle(tok, S.time, mc, sol);
  S.globalVol += sol;
  tok.flow = (tok.flow || 0) + (side === 'b' ? sol : -sol);
  if (T.tradeChat) T.tradeChat(S, tok, who, side, sol);
};

T.candle = (tok, t, mc, vol) => {
  for (const [key, iv, max] of [['c5', C.C5, C.C5_MAX], ['c60', C.C60, C.C60_MAX]]) {
    const arr = tok[key];
    const t0 = Math.floor(t / iv) * iv;
    let c = arr[arr.length - 1];
    if (!c || c[0] !== t0) {
      const o = c ? c[4] : mc;
      c = [t0, o, Math.max(o, mc), Math.min(o, mc), mc, 0];
      arr.push(c);
      if (arr.length > max) arr.splice(0, arr.length - max);
    }
    if (mc > c[2]) c[2] = mc;
    if (mc < c[3]) c[3] = mc;
    c[4] = mc;
    c[5] += vol;
  }
};

T.graduate = (S, tok) => {
  tok.stage = 'pool';
  tok.pSol = Math.max(0.1, tok.realSol - C.GRAD_FEE);
  tok.pTok = C.SUPPLY - C.CURVE_TOK;
  tok.realSol = 0;
  tok.gradAt = S.time;
  S.gradCount = (S.gradCount || 0) + 1;
  tok.hype += 0.5;
  T.post(S, tok, 'sys', `🎓 ${tok.ticker} graduated! Liquidity migrated to a pool with ${T.sol(tok.pSol)} SOL.`);
  T.post(S, tok, null, T.chat('grad'));
  T.news(S, `🎓 $${tok.ticker} graduated at ${T.usd(T.mcap(tok) * (S.solUsd || 150))} market cap`, tok.id, 'good');
  if (T.onGraduate) T.onGraduate(S, tok);
};

// ---------- stats ----------
T.change = (tok, secs) => {
  const arr = secs > 3600 ? tok.c60 : tok.c5;
  const iv = secs > 3600 ? C.C60 : C.C5;
  if (!arr.length) return 0;
  const now = arr[arr.length - 1][4];
  const idx = arr.length - 1 - Math.round(secs / iv);
  const ref = idx >= 0 ? arr[idx][1] : arr[0][1];
  return ref > 0 ? now / ref - 1 : 0;
};
T.volWin = (tok, secs) => {
  let v = 0;
  const arr = tok.c5, from = arr.length ? arr[arr.length - 1][0] - secs : 0;
  for (let i = arr.length - 1; i >= 0 && arr[i][0] > from; i--) v += arr[i][5];
  return v;
};
T.holderList = tok => Object.entries(tok.h).filter(([, a]) => a >= 1).sort((a, b) => b[1] - a[1]);
T.holderCount = tok => { let n = 0; for (const k in tok.h) if (tok.h[k] >= 1) n++; return n; };
T.circ = tok => C.SUPPLY + tok.minted;

// ---------- social feed + news ----------
T.post = (S, tok, who, text, pl) => {
  const f = { t: S.time, w: who || T.pick(S.npcs).id, text };
  if (pl !== undefined) f.pl = pl;
  tok.feed.push(f);
  if (tok.feed.length > C.FEED_MAX) tok.feed.splice(0, tok.feed.length - C.FEED_MAX);
};
T.news = (S, text, tokId, kind = 'info') => {
  S.news.push({ t: S.time, text, tok: tokId, kind });
  if (S.news.length > 60) S.news.splice(0, S.news.length - 60);
};
