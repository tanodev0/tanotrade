'use strict';
// ---------- community realism: callers, holder chat, trade reactions, questions, CTO, MEV ----------
const KOL_HANDLES = ['@degen_oracle', '@sol_sniper', '@moonmath', '@chartwizard', '@0xgambler', '@based_calls', '@trenchlord',
  '@lowcap_gems', '@frogwhisperer', '@cryptobae', '@alpha_leaks', '@microcap_mike', '@ape_academy', '@gemfinder', '@rug_survivor', '@sendooor'];

T.initCommunity = S => {
  if (!S.kols) {
    S.kols = KOL_HANDLES.map((h, i) => ({
      id: 'k' + i, h, f: Math.round(T.clamp(T.logn(10, 0.9), 3000, 450000)),
      skill: T.rnd(0.05, 0.9), pos: [], queue: [], next: S.time + T.rnd(120, 2400),
    }));
  }
  if (!S.calls) S.calls = [];
  if (!S.solUsd) S.solUsd = T.rnd(135, 175);
  const p = S.player;
  if (!p.addr) p.addr = T.addr();
  T.youAddr = T.short(p.addr);
  T.initProfile(S);
  // migrate older settings
  const st = p.settings;
  if (!st.buy) {
    st.buy = { slip: 0.3, prio: 0.001, bribe: 0.001 };
    st.sell = { slip: 0.3, prio: 0.001, bribe: 0.001 };
    st.buyPresets = [0.1, 0.5, 1, 5];
    st.sellPresets = [10, 25, 50, 100];
    st.cur = 'usd';
  }
};
T.kolPrice = k => Math.max(0.3, Math.round(k.f / 25000 * 100) / 100);

// ---------- callers ----------
const CALL_LINES = ['this one has legs', 'low cap gem, early', 'chart is clean, aping', 'narrative play, dyor', 'sending this', 'not financial advice 🫡', 'strong community, watching', 'could 10x from here'];

T.kolCall = (S, k, tok, paid) => {
  const wid = 'k:' + k.id;
  const size = T.clamp(k.f / 30000, 0.5, 12) * T.rnd(0.7, 1.3);
  const q = T.execBuy(S, tok, wid, size);
  if (q) k.pos.push({ tok: tok.id, a: q.tok, c: q.solUsed, t: S.time, sellAt: S.time + (paid ? T.rnd(20, 90) : T.rnd(45, 300)), tp: T.rnd(1.6, 3.2) });
  const mc = T.mcap(tok);
  S.calls.push({ k: k.id, tok: tok.id, tk: tok.ticker, img: tok.img, mc, peak: mc, t: S.time });
  if (S.calls.length > 40) S.calls.splice(0, S.calls.length - 40);
  const line = T.pick(CALL_LINES);
  T.post(S, tok, wid, `📢 called $${tok.ticker} to ${T.num(k.f, 0)} followers: "${line}"`);
  if (T.tweet) T.tweet(S, { kind: 'call', who: { n: k.h.slice(1), h: k.h, img: k.img, v: k.f > 100000 }, text: `$${tok.ticker} ${line}`, tok: tok.id });
  T.news(S, `📢 ${k.h} (${T.num(k.f, 0)} followers) called $${tok.ticker} at ${T.usd(mc * S.solUsd)} MC`, tok.id, 'info');
  tok.waves = tok.waves || [];
  tok.waves.push({ until: S.time + T.rnd(30, 90), rate: 0.15 + k.f / 50000, size: 1 + k.f / 300000 });
  tok.boost += 0.15 + k.f / 400000;
  if (tok.cap === undefined) T.assignCap(S, tok);
  tok.cap = Math.max(tok.cap, mc * T.rnd(1.2, 2.2) * (1 + k.f / 200000)); // a big caller brings a new crowd
  tok.members += k.f / 4000;
};

T.buyCall = (S, tokId, kolId) => {
  const tok = S.tokens[tokId], k = S.kols.find(x => x.id === kolId);
  if (!tok || tok.creator !== 'you') throw Error('Choose one of your launches.');
  if (!k) throw Error('Choose a caller.');
  if (k.queue.length) throw Error(`${k.h} already has a paid post scheduled.`);
  const price = T.kolPrice(k);
  if (price > S.player.sol) throw Error('Not enough SOL for this caller.');
  S.player.sol -= price;
  S.player.stats.spentPromo += price;
  k.queue.push({ tok: tokId, at: S.time + T.rnd(10, 45) });
  return price;
};

const kolStep = (S, dt) => {
  for (const k of S.kols) {
    // scheduled (paid) calls
    if (k.queue.length && S.time >= k.queue[0].at) {
      const job = k.queue.shift();
      const tok = S.tokens[job.tok];
      if (tok) T.kolCall(S, k, tok, true);
    }
    // organic calls
    if (S.time >= k.next) {
      k.next = S.time + T.rnd(900, 3600) * (1 + k.f / 250000);
      const cands = [];
      for (const id of S.order) {
        const t = S.tokens[id];
        if (t.status !== 'live' || t.devSold || t.frozen || t.lpPulled || S.time - t.created > 2400 || S.time - t.created < 20) continue;
        cands.push(t);
      }
      const tok = T.weighted(cands, t => k.skill * (t.vir + 0.02) * 3 + (1 - k.skill) * Math.random() + t.hype * 0.4);
      if (tok) T.kolCall(S, k, tok, false);
    }
    // known accounts launch their own coins now and then; their reputation decides how it goes
    if (k.nextDeploy === undefined) k.nextDeploy = S.time + T.rnd(900, 6000);
    if (S.time >= k.nextDeploy) {
      k.nextDeploy = S.time + T.rnd(2400, 9000);
      const narr = Math.random() < 0.5 ? S.hotNarr : T.pick(T.NARR_KEYS);
      const trust = T.trust(k.rep ?? 50);
      const shady = (k.rep ?? 50) < 45 && Math.random() < 0.6;
      T.npcLaunch(S, { narrative: narr, tok: T.genToken(narr), vir: 0.3 + trust * 0.6, capMul: (1 + Math.min(15, k.f * trust / 3000)), rug: shady ? 'hard' : Math.random() < 0.25 ? 'soft' : 'none' });
      const tok = S.tokens[S.order[S.order.length - 1]];
      if (tok) {
        tok.kdev = k.id;
        tok.att = Math.min(1.5, k.f * trust / 120000);
        tok.boost += Math.min(1.5, k.f * trust / 60000);
        tok.members += k.f * trust / 400;
        tok.waves = tok.waves || [];
        tok.waves.push({ until: S.time + T.rnd(30, 80), rate: 0.1 + k.f * trust / 25000, size: 1 + k.f / 300000 });
        T.post(S, tok, 'k:' + k.id, `👑 my new coin, $${tok.ticker}. let's go`);
        if (T.tweet) T.tweet(S, { kind: 'call', who: { n: k.h.slice(1), h: k.h, img: k.img, v: k.f > 100000 }, text: `launching my own coin: $${tok.ticker} 👑`, tok: tok.id });
        T.news(S, `👑 ${k.h} (${T.num(k.f, 0)} followers, rep ${Math.round(k.rep ?? 50)}) launched $${tok.ticker}`, tok.id, 'info');
      }
    }
    // callers take profit into their followers
    for (let i = k.pos.length - 1; i >= 0; i--) {
      const p = k.pos[i], tok = S.tokens[p.tok], wid = 'k:' + k.id;
      if (!tok || !tok.h[wid]) { k.pos.splice(i, 1); continue; }
      const mult = T.px(tok) * p.a / p.c;
      if ((S.time >= p.sellAt || mult >= p.tp || mult < 0.5) && T.canSell(tok, wid)) {
        T.execSell(S, tok, wid, tok.h[wid]);
        k.pos.splice(i, 1);
      }
    }
  }
  for (const c of S.calls) {
    if (S.time - c.t > 3600) continue;
    const tok = S.tokens[c.tok];
    if (tok) c.peak = Math.max(c.peak, T.mcap(tok));
  }
};

// ---------- holder chat ----------
const LINES = {
  moon: ['up {x} on this, not selling', 'took my initials, free ride now', 'this is printing', 'who sold early lmao', 'told you all at {mc}'],
  green: ['still early', 'holding strong 💪', 'higher lows, nice', 'adding on dips', 'chart looks healthy', 'LFG'],
  flat: ['sideways for now', 'just waiting', 'need volume', 'accumulation zone?', 'gm holders'],
  red: ['down {p}, holding', 'need a bounce here', 'dev pls do something', 'why is it dumping', 'averaging down', 'cope mode on'],
  rekt: ['down bad 💀', 'I am cooked', 'worst entry of my life', 'rug?', 'bagholder gang', 'never again'],
  outsider: ['is it too late to buy?', 'chart?', 'any socials?', 'what is the narrative?', 'how many holders?', 'is dev still in?', 'why is this pumping', 'watching this one 👀', 'ser when graduation'],
};
T.holderChat = (S, tok, m1) => {
  const keys = Object.keys(tok.h);
  let who = null, pl;
  if (keys.length && Math.random() < 0.75) {
    for (let i = 0; i < 4 && !who; i++) {
      const w = keys[Math.floor(Math.random() * keys.length)];
      const n = S.npcIndex && S.npcIndex[w];
      if (n && n.pos[tok.id] && n.pos[tok.id].c > 0) { who = w; pl = T.px(tok) * n.pos[tok.id].a / n.pos[tok.id].c - 1; }
    }
  }
  let text;
  if (!who) {
    who = T.pick(S.npcs).id;
    text = T.pick(LINES.outsider);
  } else {
    const mood = pl > 1 ? 'moon' : pl > 0.08 ? 'green' : pl > -0.08 ? 'flat' : pl > -0.5 ? 'red' : 'rekt';
    text = T.pick(LINES[mood]).replace('{x}', (pl + 1).toFixed(1) + '×').replace('{p}', Math.round(-pl * 100) + '%').replace('{mc}', T.usd(T.mcap(tok) / (pl + 1) * S.solUsd));
  }
  if (m1 < -0.25 && Math.random() < 0.3) text = T.pick(['who is dumping??', 'paper hands everywhere', 'jeets out in force', 'support broken']);
  T.post(S, tok, who, text, pl);
};

// reactions to large trades, with the wallet that made them
T.tradeChat = (S, tok, who, side, sol) => {
  if (who === 'mev' || who.startsWith('d:') || who.startsWith('b:') || who === 'bot') return;
  const big = Math.max(1.5, T.liquidity(tok) * 0.05);
  const isYou = who === 'you';
  if (sol < big && !(isYou && sol >= 1)) return;
  if (!T.chance(isYou ? 0.6 : 0.35)) return;
  const a = T.waddr(who), x = T.sol(sol, 2);
  const text = side === 'b'
    ? T.pick([`${a} just aped ${x} SOL 👀`, `big buy from ${a} (${x} SOL)`, `${a} is loading up`, `whale? ${a} bought ${x} SOL 🐋`])
    : T.pick([`${a} dumped ${x} SOL`, `jeet alert: ${a} sold ${x} SOL`, `who sold ${x}?? ${a}`, `${a} taking profit, ${x} SOL out`]);
  T.post(S, tok, null, text);
};

// ---------- questions for your coins ----------
const QUESTIONS = ['dev what is next?', 'dev are you selling?', 'any plans for socials?', 'when marketing?', 'dev pls update', 'is there a roadmap?', 'why so quiet dev?', 'will you lock liquidity?', 'dev, how much do you hold?'];
T.answerQuestions = (S, id) => {
  const tok = S.tokens[id];
  if (!tok || tok.creator !== 'you') throw Error('Choose one of your launches.');
  const n = (tok.questions || []).length;
  if (!n) throw Error('No open questions right now.');
  tok.questions = [];
  tok.boost += 0.015 * n;
  tok.members += n * 0.6;
  T.post(S, tok, 'you', `Answered ${n} question${n > 1 ? 's' : ''} in the chat 🙏`);
  if (n >= 3) T.repChange(S, 1, 0.01, 2, `Answered ${n} questions from your $${tok.ticker} community`);
  return n;
};

// ---------- MEV sandwiches ----------
T.mevRisk = (sol, slip, bribe) => (sol < 0.25 || slip < 0.03) ? 0 : Math.min(0.55, slip * 1.3) * (bribe >= 0.001 ? 0.1 : bribe > 0 ? 0.5 : 1) * (sol >= 1 ? 1 : 0.6);

// ---------- per tick ----------
T.communityStep = (S, dt) => {
  S.solUsd += (155 - S.solUsd) * 0.00003 * dt + T.gauss() * 0.04 * Math.sqrt(dt);
  kolStep(S, dt);
  T.profileStep(S, dt);
  for (const id of S.order) {
    const tok = S.tokens[id];
    if (tok.status !== 'live') continue;
    // follower waves after a call
    if (tok.waves && tok.waves.length) {
      tok.waves = tok.waves.filter(w => w.until > S.time);
      for (const w of tok.waves) {
        let x = w.rate * dt;
        while (x > 0) {
          // followers arrive with their own money; tickets get bigger as the coin grows
          if (Math.random() < Math.min(1, x)) T.outsideBuy(S, tok, (0.2 + T.mcap(tok) * 0.0015) * T.logn(0, 0.8) * (w.size || 1));
          x -= 1;
        }
      }
    }
    // community takeover after the dev leaves
    if (tok.devSold && !tok.cto && !tok.lpPulled && !tok.frozen && tok.creator !== 'you' &&
        S.time - tok.created > 300 && tok.members > 15 && T.mcap(tok) >= (tok.mc0 || 30) * 1.1 && T.chance(0.004 * dt)) {
      tok.cto = true;
      tok.boost += 0.4;
      T.post(S, tok, 'sys', '🤝 Community takeover: holders opened a new chat and took over the project.');
      T.news(S, `🤝 Community takeover (CTO) on $${tok.ticker}`, tok.id, 'good');
    }
    // your community asks you things; ignoring them costs members
    if (tok.creator === 'you') {
      tok.questions = tok.questions || [];
      if (tok.questions.length < 25 && T.chance(Math.min(0.08, (tok.members + 5) * 0.0004) * dt)) {
        tok.questions.push(S.time);
        T.post(S, tok, null, T.pick(QUESTIONS));
      }
      const stale = tok.questions.filter(t => S.time - t > 120).length;
      if (stale) {
        tok.members = Math.max(0, tok.members - stale * 0.01 * dt);
        if (T.chance(0.004 * dt)) T.post(S, tok, null, T.pick(['dev is silent 👀', 'no answers from dev...', 'dev abandoned?', 'anyone home?']));
      }
    }
  }
};
