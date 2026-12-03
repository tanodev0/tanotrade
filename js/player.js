'use strict';
// ---------- the player: wallet, orders, launches, creator tools, career ----------
T.initPlayer = S => {
  S.player = {
    sol: 10, pos: {}, hist: [], orders: [], pending: [], realized: 0, feesPaid: 0,
    xp: 0, rep: 50, nw: [], watch: [], ach: {}, startNW: 10, deposits: 0,
    stats: { trades: 0, buys: 0, sells: 0, vol: 0, wins: 0, losses: 0, best: 0, worst: 0, bestMult: 0,
      launches: 0, grads: 0, claimed: 0, rugged: 0, spentPromo: 0 },
    settings: { buy: { slip: 0.3, prio: 0.001, bribe: 0.001 }, sell: { slip: 0.3, prio: 0.001, bribe: 0.001 }, buyPresets: [0.1, 0.5, 1, 5], sellPresets: [10, 25, 50, 100], cur: 'usd' },
    bot: null, lastNW: 0,
  };
};
const P = S => S.player;

T.playerInvolved = (S, tok) => {
  const p = P(S);
  return tok.creator === 'you' || !!p.pos[tok.id] || p.watch.includes(tok.id) ||
    p.orders.some(o => o.tok === tok.id) || p.pending.some(o => o.tok === tok.id) ||
    (p.bot && p.bot.tok === tok.id) || S.viewing === tok.id;
};

T.posValue = (tok, amt) => {
  if (!tok || !(amt > 0)) return 0;
  const q = T.quoteSell(tok, amt);
  return q ? q.sol : 0;
};

T.netWorth = S => {
  const p = P(S);
  let v = p.sol;
  for (const id in p.pos) v += T.posValue(S.tokens[id], p.pos[id].a);
  for (const id of S.order) { const t = S.tokens[id]; if (t.creator === 'you') v += t.creatorFees; }
  for (const o of p.pending) if (o.side === 'b') v += o.amt;
  if (p.bot) { v += p.bot.sol; v += T.posValue(S.tokens[p.bot.tok], S.tokens[p.bot.tok]?.h.bot || 0); }
  return v;
};

// ---------- trading ----------
const latency = (prio, bribe = 0) => T.rnd(0.5, 2.5) / (1 + prio / 0.0005 + bribe / 0.0005);

T.submit = (S, tokId, side, amt, opts = {}) => {
  const p = P(S), tok = S.tokens[tokId];
  if (!tok) throw Error('Token not found.');
  const cfg = side === 'b' ? p.settings.buy : p.settings.sell;
  const prio = opts.prio ?? cfg.prio;
  const slip = opts.slip ?? cfg.slip;
  const bribe = opts.bribe ?? cfg.bribe;
  const fee = prio + bribe + C.TX_FEE;
  if (side === 'b') {
    if (!(amt > 0)) throw Error('Enter a positive SOL amount.');
    if (amt + fee > p.sol + 1e-9) throw Error('Not enough SOL, including fees.');
    const q = T.quoteBuy(tok, amt);
    if (!q) throw Error('No liquidity to buy from.');
    p.sol -= amt + fee;
    p.feesPaid += fee;
    p.pending.push({ id: T.uid('tx'), tok: tokId, side, amt, slip, bribe, min: q.tok * (1 - slip), at: S.time + latency(prio, bribe), src: opts.src || 'manual' });
  } else {
    const have = p.pos[tokId]?.a || 0;
    const reserved = p.pending.filter(o => o.tok === tokId && o.side === 's').reduce((a, o) => a + o.amt, 0);
    amt = Math.min(amt, have - reserved);
    if (!(amt > 0)) throw Error('Not enough tokens.');
    if (!T.canSell(tok, 'you')) throw Error('Token permission blocked this transfer. Sells are frozen.');
    const q = T.quoteSell(tok, amt);
    if (!q || q.sol <= fee) throw Error('Sale does not cover execution fees.');
    if (fee > p.sol) throw Error('Not enough SOL to pay the transaction fees.');
    p.sol -= fee;
    p.feesPaid += fee;
    p.pending.push({ id: T.uid('tx'), tok: tokId, side, amt, slip, bribe, min: q.sol * (1 - slip), at: S.time + latency(prio, bribe), src: opts.src || 'manual' });
  }
};

const settle = (S, o) => {
  const p = P(S), tok = S.tokens[o.tok];
  if (!tok) { if (o.side === 'b') p.sol += o.amt; return T.notify(S, 'Order cancelled: token no longer listed.', 'bad'); }
  if (o.side === 'b') {
    // MEV bots watch the mempool: a loose slippage and no bribe invite a sandwich
    const q0 = T.quoteBuy(tok, o.amt);
    let sandwiched = false;
    if (q0 && T.chance(T.mevRisk(o.amt, o.slip ?? 0.3, o.bribe ?? 0))) {
      // the bot front-runs with just enough to push you near your slippage limit
      let front = o.amt * T.rnd(1.5, 4);
      for (let i = 0; i < 6; i++) {
        const fake = { ...tok };
        const f = T.quoteBuy(fake, front);
        if (!f) break;
        if (fake.stage === 'curve') { fake.vSol += f.net; fake.vTok -= f.tok; fake.sold += f.tok; } else { fake.pSol += f.net; fake.pTok -= f.tok; }
        const after = T.quoteBuy(fake, o.amt);
        if (after && after.tok >= o.min * 1.01) break;
        front *= 0.6;
      }
      if (T.execBuy(S, tok, 'mev', front)) sandwiched = true;
    }
    const q = T.quoteBuy(tok, o.amt);
    if (!q || q.tok < o.min) {
      p.sol += o.amt;
      if (sandwiched && tok.h.mev) T.execSell(S, tok, 'mev', tok.h.mev);
      return T.notify(S, `Buy of $${tok.ticker} failed: price moved beyond your ${Math.round((o.slip ?? 0.3) * 100)}% slippage.`, 'bad');
    }
    T.execBuy(S, tok, 'you', o.amt);
    p.sol += o.amt - q.solUsed; // refund partial fills at graduation
    const pos = p.pos[tok.id] || (p.pos[tok.id] = { a: 0, c: 0, bought: 0, sold: 0, t: S.time });
    pos.a += q.tok; pos.c += q.solUsed; pos.bought += q.solUsed;
    record(S, tok, 'b', q.solUsed, q.tok, 0, o.src);
    if (sandwiched) {
      if (tok.h.mev) T.execSell(S, tok, 'mev', tok.h.mev);
      const lost = 1 - q.tok / q0.tok;
      p.stats.sandwiched = (p.stats.sandwiched || 0) + 1;
      T.notify(S, `🥪 Sandwiched by an MEV bot on $${tok.ticker}: you got ${Math.round(lost * 100)}% fewer tokens. Lower slippage or a bribe protects you.`, 'bad');
    } else T.notify(S, `Bought ${T.num(q.tok)} $${tok.ticker} for ${T.sol(q.solUsed)} SOL`, 'good');
  } else {
    const pos = p.pos[tok.id];
    if (!pos) return;
    const amt = Math.min(o.amt, pos.a, tok.h.you || 0);
    if (!T.canSell(tok, 'you')) return T.notify(S, `Sell of $${tok.ticker} failed: transfers are frozen.`, 'bad');
    const q = T.quoteSell(tok, amt);
    if (!q || q.sol < o.min) return T.notify(S, `Sell of $${tok.ticker} failed: price moved beyond your slippage.`, 'bad');
    T.execSell(S, tok, 'you', amt);
    const costPart = pos.c * (amt / pos.a);
    const pnl = q.sol - costPart;
    pos.a -= amt; pos.c -= costPart; pos.sold += q.sol;
    p.sol += q.sol;
    p.realized += pnl;
    record(S, tok, 's', q.sol, amt, pnl, o.src);
    if (pnl >= 0) p.stats.wins++; else p.stats.losses++;
    p.stats.best = Math.max(p.stats.best, pnl);
    p.stats.worst = Math.min(p.stats.worst, pnl);
    if (costPart > 0.01) p.stats.bestMult = Math.max(p.stats.bestMult, q.sol / costPart);
    if (pos.a < 1) delete p.pos[tok.id];
    if (tok.creator === 'you') creatorSold(S, tok, amt);
    if (T.onPlayerSell) T.onPlayerSell(S, tok, pnl, costPart > 0 ? q.sol / costPart : 0);
    T.notify(S, `Sold ${T.num(amt)} $${tok.ticker} for ${T.sol(q.sol)} SOL (${pnl >= 0 ? '+' : ''}${T.sol(pnl)})`, pnl >= 0 ? 'good' : 'bad');
  }
};

const record = (S, tok, side, sol, amt, pnl, src) => {
  const p = P(S);
  p.hist.push({ t: S.time, tok: tok.id, tk: tok.ticker, em: tok.emoji, img: tok.img, side, sol, amt, pnl, mc: T.mcap(tok), src });
  if (p.hist.length > 600) p.hist.splice(0, p.hist.length - 600);
  p.stats.trades++; p.stats[side === 'b' ? 'buys' : 'sells']++; p.stats.vol += sol;
  p.xp += sol * 10 + (pnl > 0 ? pnl * 25 : 0) + 1;
};

const creatorSold = (S, tok, amt) => {
  tok.devSoldAmt = (tok.devSoldAmt || 0) + amt;
  if (!tok.devSold && tok.dev0 > 0 && tok.devSoldAmt > tok.dev0 * 0.3) {
    tok.devSold = true; tok.devSoldAt = S.time;
    tok.members *= 0.6;
    T.repChange(S, -10, -0.15, 0, `Rugged your own coin $${tok.ticker}`, true);
    T.post(S, tok, null, T.chat('rug'));
    T.news(S, `👀 The creator of $${tok.ticker} (you) sold a large part of their allocation`, tok.id, 'bad');
    T.notify(S, 'Your community noticed the creator selling. Confidence dropped and reputation fell.', 'bad');
  }
};

T.sellInitials = (S, tokId) => {
  const p = P(S), tok = S.tokens[tokId], pos = p.pos[tokId];
  if (!tok || !pos) throw Error('You do not hold this token.');
  const target = pos.c;
  if (!(target > 0)) throw Error('Your initials are already out.');
  const full = T.quoteSell(tok, pos.a);
  if (!full || full.sol <= target) throw Error('Your position is worth less than your initial investment.');
  let lo = 0, hi = pos.a;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; const q = T.quoteSell(tok, mid); if (q && q.sol >= target) hi = mid; else lo = mid; }
  T.submit(S, tokId, 's', hi, { src: 'initials' });
  return hi / pos.a;
};

T.cancelOrder = (S, id) => { const p = P(S); p.orders = p.orders.filter(o => o.id !== id); };
T.addOrder = (S, o) => {
  const p = P(S);
  if (!S.tokens[o.tok]) throw Error('Token not found.');
  if (!(o.mc > 0)) throw Error('Enter a valid market cap trigger.');
  if (o.kind === 'limit' && !(o.sol > 0)) throw Error('Enter a SOL amount.');
  if (o.kind !== 'limit' && !(o.pct > 0 && o.pct <= 1)) throw Error('Enter a percentage between 1 and 100.');
  if (p.orders.length >= 30) throw Error('You can keep at most 30 open orders.');
  p.orders.push({ id: T.uid('o'), created: S.time, ...o });
};

// ---------- launching ----------
T.launch = (S, f) => {
  const p = P(S);
  const name = (f.name || '').trim(), ticker = (f.ticker || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (name.length < 2) throw Error('Give your coin a name (2+ characters).');
  if (ticker.length < 2 || ticker.length > 10) throw Error('Ticker must be 2–10 letters or digits.');
  const init = +f.initial || 0;
  if (init < 0) throw Error('Enter a valid non-negative initial purchase.');
  const custom = f.route === 'custom';
  const liq = custom ? +f.liqSol : 0;
  if (custom && !(liq >= 1)) throw Error('Custom pools need at least 1 SOL of liquidity.');
  const poolPct = custom ? T.clamp(+f.poolPct || 80, 10, 100) / 100 : 0;
  const cost = C.LAUNCH_COST + init + liq + (custom ? 0.1 : 0);
  if (cost > p.sol) throw Error('The launch exceeds your SOL balance.');
  const hot = f.narrative === S.hotNarr;
  const vir = T.clamp(0.1 + T.rnd(0, 0.15) + (hot ? 0.12 : 0) + (f.desc && f.desc.length > 25 ? 0.03 : 0) + (p.rep - 50) / 500, 0.02, 0.8);
  const perms = custom ? { lp: f.lp === 'creator' ? 'creator' : 'locked', mint: !!f.mint, freeze: !!f.freeze } : null;
  const tok = T.newToken(S, {
    name, ticker, emoji: f.emoji || '🪙', img: f.img || T.pickImg('', f.narrative), desc: (f.desc || '').slice(0, 280), narrative: f.narrative,
    creator: 'you', vir, hype: 0.05 + p.rep / 500, route: custom ? 'custom' : 'curve', perms,
    liqSol: liq, liqTok: C.SUPPLY * poolPct, hue: f.hue,
  });
  if (custom) {
    tok.trust = (perms.lp === 'creator' ? 0.5 : 1) * (perms.mint ? 0.6 : 1) * (perms.freeze ? 0.4 : 1);
    T.candle(tok, S.time, T.mcap(tok), 0);
    tok.ath = T.mcap(tok);
  }
  // creator prestige: a big, trusted account launching is an event; a known rugger is avoided
  const pr = p.profile, aud = pr.followers * T.trust(p.rep);
  const prestige = (1 + Math.min(15, aud / 2500)) * (p.rep < 30 ? 0.35 + p.rep / 50 : 1);
  T.assignCap(S, tok, prestige);
  tok.prestige = prestige;
  tok.att = Math.min(1.5, aud / 25000);
  tok.boost += Math.min(1.8, aud / 15000);
  tok.members += aud / 250;
  if (aud > 300) {
    tok.waves = tok.waves || [];
    tok.waves.push({ until: S.time + T.rnd(25, 70), rate: 0.03 + aud / 10000, size: 1 + aud / 80000 });
  }
  if (aud > 2000) T.news(S, `👑 ${pr.handle} (${T.num(pr.followers, 0)} followers) just launched $${ticker}`, tok.id, 'good');
  if (T.tweet) T.tweet(S, { kind: 'call', who: { n: pr.handle.slice(1), h: pr.handle, img: pr.img, v: pr.followers > 50000 }, text: `just launched $${ticker} 👀 ${(f.desc || '').slice(0, 80)}`, tok: tok.id });
  p.sol -= cost - init;
  p.feesPaid += C.LAUNCH_COST + (custom ? 0.1 : 0);
  if (custom && poolPct < 1) {
    const mine = C.SUPPLY * (1 - poolPct);
    tok.h.you = mine;
    p.pos[tok.id] = { a: mine, c: 0, bought: 0, sold: 0, t: S.time };
  }
  if (init > 0) {
    p.sol -= init;
    const q = T.execBuy(S, tok, 'you', init);
    if (q) {
      p.sol += init - q.solUsed;
      const pos = p.pos[tok.id] || (p.pos[tok.id] = { a: 0, c: 0, bought: 0, sold: 0, t: S.time });
      pos.a += q.tok; pos.c += q.solUsed; pos.bought += q.solUsed;
      record(S, tok, 'b', q.solUsed, q.tok, 0, 'launch');
    } else p.sol += init;
  }
  tok.dev0 = tok.h.you || 0;
  tok.mc0 = T.mcap(tok);
  p.stats.launches++;
  p.xp += 50;
  T.post(S, tok, 'you', 'Launched! Welcome everyone.');
  T.news(S, `🆕 You launched $${tok.ticker} (${T.NARRATIVES[f.narrative].label})`, tok.id, 'info');
  return tok;
};

T.onGraduate = (S, tok) => {
  if (tok.creator === 'you') {
    const p = P(S); p.stats.grads++; p.xp += 500;
    T.repChange(S, 15, 0.15, 50, `Your coin $${tok.ticker} graduated`, true);
    T.notify(S, `🎓 Your coin $${tok.ticker} graduated!`, 'good');
  }
};

// ---------- creator tools ----------
const mine = (S, id) => {
  const tok = S.tokens[id];
  if (!tok || tok.creator !== 'you') throw Error('Choose one of your launches.');
  return tok;
};

T.POSTS = {
  update:    { label: 'Project update', desc: 'Share progress. Steady, reliable interest.', cd: 60 },
  meme:      { label: 'Post a meme', desc: 'Usually small reach, sometimes goes viral.', cd: 60 },
  milestone: { label: 'Celebrate milestone', desc: 'Needs 2× from launch or a graduation.', cd: 120 },
  roadmap:   { label: 'Share roadmap', desc: 'Attracts members who stay longer.', cd: 180 },
};
T.creatorPost = (S, id, kind) => {
  const tok = mine(S, id);
  const cfg = T.POSTS[kind];
  if (S.time - tok.lastPost < cfg.cd) throw Error(`Wait ${Math.ceil(cfg.cd - (S.time - tok.lastPost))}s before posting again.`);
  let boost = 0, mem = 0, msg = '';
  const trustF = tok.devSold ? 0.3 : 1;
  if (kind === 'update') { boost = T.rnd(0.06, 0.14); mem = T.rnd(3, 10); msg = T.pick(['Building every day 🛠️', 'New website and art dropping soon', 'Thanks to everyone holding, more coming', 'Listing the coin on trackers today']); }
  if (kind === 'meme') {
    if (T.chance(0.12 + tok.vir * 0.3)) { boost = T.rnd(0.5, 1.1); mem = T.rnd(20, 60); msg = 'This meme is going viral 😂🔥'; T.news(S, `😂 A $${tok.ticker} meme is spreading fast`, tok.id, 'good'); }
    else { boost = T.rnd(0.01, 0.06); mem = T.rnd(0, 4); msg = T.pick(['meme drop 🖼️', 'new meme just dropped', 'rate this meme 1-10']); }
  }
  if (kind === 'milestone') {
    if (!(tok.gradAt || T.mcap(tok) >= tok.mc0 * 2)) throw Error('No milestone yet. Reach 2× from launch or graduate first.');
    boost = T.rnd(0.15, 0.3); mem = T.rnd(10, 25); msg = tok.gradAt ? 'WE GRADUATED. Thank you all 🎓' : 'We just 2×ed from launch! 🚀';
  }
  if (kind === 'roadmap') { boost = T.rnd(0.04, 0.1); mem = T.rnd(10, 25); msg = 'Roadmap: phase 1 community, phase 2 merch, phase 3 ???'; }
  tok.boost += boost * trustF; tok.members += mem * trustF; tok.lastPost = S.time; tok.posts++;
  T.post(S, tok, 'you', msg);
  P(S).xp += 5;
  return { boost, mem };
};

T.AUDIENCES = {
  relevant: { label: 'Narrative fans', desc: 'People interested in this narrative. Cheap, better when the narrative is hot.', cost: 0.05, boost: 0.0025, mem: 0.15 },
  broad:    { label: 'Broad exploration', desc: 'Wide reach, average relevance.', cost: 0.12, boost: 0.004, mem: 0.22 },
  sponsored:{ label: 'Sponsored placements', desc: 'Paid feeds and callers. Strong but expensive.', cost: 0.3, boost: 0.008, mem: 0.3 },
};
T.startCampaign = (S, id, aud, budget) => {
  const tok = mine(S, id);
  if (!T.AUDIENCES[aud]) throw Error('Choose an audience.');
  if (!(budget > 0)) throw Error('Enter a budget.');
  if (budget > P(S).sol) throw Error('Your budget exceeds your SOL balance.');
  const active = S.order.filter(i => S.tokens[i].campaign && S.tokens[i].campaign.on).length;
  if (!(tok.campaign && tok.campaign.on) && active >= 3) throw Error('Manage at most three campaigns at once.');
  tok.campaign = { aud, budget, spent: 0, on: true, started: S.time };
};
T.toggleCampaign = (S, id) => {
  const tok = mine(S, id);
  if (!tok.campaign) return;
  if (tok.campaign.spent >= tok.campaign.budget) throw Error('Budget finished. Start a new campaign.');
  tok.campaign.on = !tok.campaign.on;
};
T.stopCampaign = (S, id) => { const tok = mine(S, id); tok.campaign = null; };

T.ACTIVITIES = {
  ama:     { label: 'AMA session', desc: 'Answer questions live. Free, needs 15 members.', cost: 0, dur: 120, boost: 0.002, mem: 0.12, need: 15 },
  raid:    { label: 'Social raid', desc: 'Members flood the timeline for a minute.', cost: 0.1, dur: 60, boost: 0.01, mem: 0.1, need: 5 },
  contest: { label: 'Meme contest', desc: 'Prize pool of 0.5 SOL. Members create and share memes.', cost: 0.5, dur: 180, boost: 0.005, mem: 0.25, need: 10 },
  meetup:  { label: 'Community meetup', desc: 'Costs 1 SOL. Strong long-term member growth.', cost: 1, dur: 300, boost: 0.003, mem: 0.45, need: 30 },
  airdrop: { label: 'Airdrop 1% supply', desc: 'Send 1% of supply from your bag to 25 wallets. Recipients may sell.', cost: 0, dur: 30, boost: 0.006, mem: 1, need: 0 },
};
T.startActivity = (S, id, kind) => {
  const tok = mine(S, id), p = P(S), cfg = T.ACTIVITIES[kind];
  if (!cfg) throw Error('Unknown activity.');
  const running = Object.values(tok.acts).filter(a => a.until > S.time);
  if (running.length >= 2) throw Error('Two activities are already running. Wait for a slot.');
  if (tok.acts[kind] && tok.acts[kind].until > S.time) throw Error('This activity is already running.');
  if (tok.members < cfg.need) throw Error(`Needs at least ${cfg.need} community members.`);
  if (cfg.cost > p.sol) throw Error('Not enough SOL.');
  if (kind === 'airdrop') {
    const amt = C.SUPPLY * 0.01;
    if ((tok.h.you || 0) < amt) throw Error('You need at least 1% of supply in your wallet.');
    tok.h.you -= amt;
    const pos = p.pos[tok.id];
    if (pos) { const frac = amt / pos.a; pos.c *= 1 - frac; pos.a -= amt; if (pos.a < 1) delete p.pos[tok.id]; }
    for (let i = 0; i < 25; i++) {
      const n = T.pick(S.npcs);
      tok.h[n.id] = (tok.h[n.id] || 0) + amt / 25;
      const e = n.pos[tok.id];
      if (e) e.a += amt / 25;
      else n.pos[tok.id] = { a: amt / 25, c: Math.max(0.01, T.px(tok) * amt / 25), t: S.time, tp: T.rnd(1, 3), hold: T.rnd(30, 1200) };
    }
  }
  p.sol -= cfg.cost;
  p.stats.spentPromo += cfg.cost;
  tok.acts[kind] = { until: S.time + cfg.dur };
  T.post(S, tok, 'you', { ama: 'AMA starting now, ask anything 🎙️', raid: 'RAID TIME ⚔️ go go go', contest: 'Meme contest is live! 0.5 SOL prize 🏆', meetup: 'Community meetup today 🤝', airdrop: 'Airdrop sent to the community 🎁' }[kind]);
  p.xp += 10;
};

T.claimFees = (S, id) => {
  const p = P(S);
  const toks = id ? [mine(S, id)] : S.order.map(i => S.tokens[i]).filter(t => t.creator === 'you');
  let sum = 0;
  for (const t of toks) { sum += t.creatorFees; t.creatorFees = 0; }
  if (sum <= 0) throw Error('No unclaimed creator fees yet. Fees accrue when someone trades your coin.');
  p.sol += sum; p.stats.claimed += sum;
  return sum;
};

T.pullLiquidity = (S, id) => {
  const tok = mine(S, id), p = P(S);
  if (tok.route !== 'custom' || !tok.perms || tok.perms.lp !== 'creator') throw Error('Pool liquidity is locked.');
  if (tok.lpPulled) throw Error('Liquidity was already withdrawn.');
  const taken = tok.pSol * 0.99;
  tok.pSol -= taken; tok.lpPulled = true; tok.devSold = true; tok.devSoldAt = S.time;
  p.sol += taken;
  T.repChange(S, -30, -0.4, 0, `Pulled the liquidity of $${tok.ticker}`);
  T.candle(tok, S.time, T.mcap(tok), 0);
  T.post(S, tok, 'sys', `⚠️ Creator withdrew ${T.sol(taken)} SOL of pool liquidity.`);
  T.news(S, `🫗 $${tok.ticker} liquidity was pulled by its creator (you)`, tok.id, 'bad');
  return taken;
};

// ---------- volume bot ----------
T.startBot = (S, id, fund, size, every) => {
  const tok = mine(S, id), p = P(S);
  if (p.bot) throw Error('Stop your current bot first.');
  if (!(fund > 0) || fund > p.sol) throw Error('Fund amount exceeds your SOL balance.');
  if (!(size > 0)) throw Error('Enter a trade size.');
  p.sol -= fund;
  p.bot = { tok: tok.id, sol: fund, fund, size, every: Math.max(2, every || 5), next: S.time + 1, trades: 0, vol: 0 };
};
T.stopBot = S => {
  const p = P(S);
  if (!p.bot) return 0;
  const tok = S.tokens[p.bot.tok];
  let back = p.bot.sol;
  if (tok && tok.h.bot) { const q = T.execSell(S, tok, 'bot', tok.h.bot); if (q) back += q.sol; }
  p.sol += back;
  p.bot = null;
  return back;
};

// ---------- per tick ----------
T.playerStep = (S, dt, quiet) => {
  const p = P(S);
  // settle pending
  if (p.pending.length) {
    const due = p.pending.filter(o => o.at <= S.time);
    if (due.length) {
      p.pending = p.pending.filter(o => o.at > S.time);
      for (const o of due) settle(S, o);
    }
  }
  // trigger orders
  if (p.orders.length) {
    for (const o of p.orders.slice()) {
      const tok = S.tokens[o.tok];
      if (!tok) { T.cancelOrder(S, o.id); continue; }
      const mc = o.usd ? T.mcap(tok) * S.solUsd : T.mcap(tok); // triggers are set in USD
      const hit = (o.kind === 'limit' && mc <= o.mc) || (o.kind === 'tp' && mc >= o.mc) || (o.kind === 'sl' && mc <= o.mc);
      if (!hit) continue;
      T.cancelOrder(S, o.id);
      try {
        if (o.kind === 'limit') T.submit(S, o.tok, 'b', o.sol, { src: 'limit' });
        else {
          const have = p.pos[o.tok]?.a || 0;
          if (have > 0) T.submit(S, o.tok, 's', have * o.pct, { src: o.kind, slip: Math.max(p.settings.sell.slip, o.kind === 'sl' ? 0.5 : 0.25) });
        }
        T.notify(S, `${{ limit: 'Limit buy', tp: 'Take-profit', sl: 'Stop-loss' }[o.kind]} triggered on $${tok.ticker}`, 'info');
      } catch (e) { T.notify(S, `Order on $${tok.ticker} could not run: ${e.message}`, 'bad'); }
    }
  }
  // creator: campaigns + activities
  for (const id of S.order) {
    const tok = S.tokens[id];
    if (tok.creator !== 'you') continue;
    const c = tok.campaign;
    if (c && c.on) {
      const a = T.AUDIENCES[c.aud];
      const cost = a.cost / 60 * dt;
      if (cost > p.sol || c.spent + cost > c.budget + 1e-9) {
        c.on = false;
        T.notify(S, c.spent + cost > c.budget ? `Campaign for $${tok.ticker} finished its budget.` : `Campaign for $${tok.ticker} paused: not enough SOL.`, 'info');
      } else {
        p.sol -= cost; c.spent += cost; p.stats.spentPromo += cost;
        const narrF = c.aud === 'relevant' && tok.narrative === S.hotNarr ? 1.6 : 1;
        const trust = tok.devSold ? 0.3 : 1;
        tok.boost += a.boost * dt * narrF * trust * T.rnd(0.5, 1.5);
        tok.members += a.mem * dt * narrF * trust * T.rnd(0.5, 1.5);
      }
    }
    for (const k in tok.acts) {
      const act = tok.acts[k];
      if (act.until > S.time) {
        const cfg = T.ACTIVITIES[k];
        tok.boost += cfg.boost * dt;
        tok.members += cfg.mem * dt * (k === 'airdrop' ? 1 : T.rnd(0.5, 1.5));
      } else if (!act.done) {
        act.done = true;
        if (k === 'contest' && T.chance(0.3)) { tok.boost += 0.6; T.post(S, tok, 'sys', '🏆 The winning meme is spreading beyond the community!'); }
      }
    }
    if (tok.status === 'dead' && tok.boost > 0.25) { tok.status = 'live'; tok.lastTrade = S.time; }
  }
  // volume bot
  const b = p.bot;
  if (b && S.time >= b.next) {
    const tok = S.tokens[b.tok];
    b.next = S.time + b.every * T.rnd(0.6, 1.4);
    if (!tok) { T.stopBot(S); }
    else {
      const held = tok.h.bot || 0;
      const sellIt = held > 0 && (b.sol < b.size || T.chance(0.5));
      if (sellIt) {
        const q = T.execSell(S, tok, 'bot', held);
        if (q) { b.sol += q.sol - C.TX_FEE; b.trades++; b.vol += q.sol; }
      } else if (b.sol >= b.size + C.TX_FEE) {
        const q = T.execBuy(S, tok, 'bot', b.size * T.rnd(0.7, 1.3));
        if (q) { b.sol -= q.solUsed + C.TX_FEE; b.trades++; b.vol += q.solUsed; }
      } else {
        T.notify(S, 'Volume bot ran out of SOL and stopped.', 'info');
        T.stopBot(S);
      }
    }
  }
  // net worth + career
  if (S.time - p.lastNW >= 15) {
    p.lastNW = S.time;
    p.nw.push([S.time, T.netWorth(S)]);
    if (p.nw.length > 2000) p.nw = p.nw.filter((_, i) => i % 2 === 0 || i > 1800);
    if (!quiet) T.checkAchievements(S);
  }
};

// ---------- career ----------
T.LEVELS = ['Tourist', 'Lurker', 'Chart Watcher', 'Degen', 'Ape', 'Trencher', 'Alpha Hunter', 'Whale Watcher', 'Market Mover', 'Legend', 'Mythic'];
T.level = xp => {
  let lvl = 0, need = 100, acc = 0;
  while (xp >= acc + need && lvl < 60) { acc += need; lvl++; need = Math.round(need * 1.5); }
  return { lvl: lvl + 1, title: T.LEVELS[Math.min(lvl, T.LEVELS.length - 1)], into: xp - acc, need };
};
T.ACH = [
  ['first-trade', '🫡', 'First fill', 'Complete your first trade.', S => P(S).stats.trades >= 1],
  ['first-win', '💚', 'Green day', 'Close a trade in profit.', S => P(S).stats.wins >= 1],
  ['2x', '✌️', 'Double up', 'Sell a position for 2× its cost.', S => P(S).stats.bestMult >= 2],
  ['10x', '🔟', 'Ten bagger', 'Sell a position for 10× its cost.', S => P(S).stats.bestMult >= 10],
  ['100t', '⚡', 'Hyperactive', 'Make 100 trades.', S => P(S).stats.trades >= 100],
  ['nw20', '🥉', '20 SOL club', 'Reach 20 SOL net worth.', S => T.netWorth(S) >= 20],
  ['nw100', '🥈', '100 SOL club', 'Reach 100 SOL net worth.', S => T.netWorth(S) >= 100],
  ['nw1000', '🥇', '1,000 SOL club', 'Reach 1,000 SOL net worth.', S => T.netWorth(S) >= 1000],
  ['launch', '🚀', 'Creator', 'Launch your first coin.', S => P(S).stats.launches >= 1],
  ['grad', '🎓', 'Graduate', 'Get one of your coins to graduate.', S => P(S).stats.grads >= 1],
  ['fees', '💸', 'Fee collector', 'Claim 1 SOL of creator fees.', S => P(S).stats.claimed >= 1],
  ['community', '👥', 'Community builder', 'Grow a coin to 500 members.', S => S.order.some(i => S.tokens[i].creator === 'you' && S.tokens[i].members >= 500)],
  ['vol100', '🌊', 'Volume', 'Trade 100 SOL of total volume.', S => P(S).stats.vol >= 100],
  ['rekt', '🪦', 'Rekt', 'Close a trade at a loss of 2+ SOL.', S => P(S).stats.worst <= -2],
];
T.checkAchievements = S => {
  const p = P(S);
  for (const [id, icon, name, , test] of T.ACH) {
    if (!p.ach[id] && test(S)) { p.ach[id] = S.time; p.xp += 100; T.notify(S, `${icon} Achievement unlocked: ${name}`, 'good'); }
  }
};

T.notify = (S, msg, kind) => { if (T.toast) T.toast(msg, kind); };
