'use strict';
// ---------- your public profile: followers, reputation, calls ----------
T.trust = rep => T.clamp(Math.pow(rep / 100, 1.5), 0.04, 1);

T.initProfile = S => {
  const p = S.player;
  if (!p.profile) p.profile = { handle: '@trader' + T.ri(100, 9999), bio: '', img: T.pick(T.narrImages('animals')), followers: 120, calls: [], lastCall: -999, log: [], fAcc: 0, lastOrganic: S.time };
  for (const k of S.kols) {
    if (k.rep === undefined) k.rep = Math.round(35 + k.skill * 50);
    if (!k.img) k.img = T.pick(T.ALLIMG);
    if (k.n === undefined) { k.n = 0; k.hits = 0; }
  }
};

// every reputation change goes through here so it is logged and visible
T.repChange = (S, dRep, dPct, dFlat, reason, quiet) => {
  const p = S.player, pr = p.profile;
  const before = pr.followers, rep0 = p.rep;
  p.rep = T.clamp(p.rep + dRep, 0, 100);
  dRep = Math.round((p.rep - rep0) * 10) / 10; // log what actually changed (capped at 0–100)
  pr.followers = Math.max(0, Math.round(pr.followers * (1 + dPct) + dFlat));
  const df = pr.followers - before;
  pr.log.push({ t: S.time, dr: dRep, df, reason });
  if (pr.log.length > 80) pr.log.splice(0, pr.log.length - 80);
  if (!quiet) T.notify(S, `${dRep >= 0 ? '⬆' : '⬇'} Reputation ${dRep >= 0 ? '+' : ''}${dRep} · followers ${df >= 0 ? '+' : ''}${df} — ${reason}`, dRep >= 0 ? 'good' : 'bad');
};

T.callReach = S => {
  const p = S.player, pr = p.profile;
  const recent = pr.calls.filter(c => S.time - c.t < 600).length;
  return { reach: pr.followers * T.trust(p.rep) * (recent >= 3 ? 0.3 : 1), spam: recent >= 3 };
};

T.postCall = (S, tokId, text, side) => {
  const p = S.player, pr = p.profile, tok = S.tokens[tokId];
  if (!tok) throw Error('Token not found.');
  text = (text || '').trim().slice(0, 200);
  if (text.length < 3) throw Error('Write a comment (3+ characters).');
  if (S.time - pr.lastCall < 45) throw Error(`Wait ${Math.ceil(45 - (S.time - pr.lastCall))}s before posting again.`);
  const { reach, spam } = T.callReach(S);
  if (side === 'bull') {
    tok.waves = tok.waves || [];
    tok.waves.push({ until: S.time + T.rnd(30, 80), rate: 0.05 + reach / 8000, size: 1 + reach / 60000 });
    tok.boost += 0.03 + reach / 100000;
    tok.members += reach / 600;
    // your audience lifts how far the coin can go, more if people trust you
    if (tok.cap === undefined) T.assignCap(S, tok);
    const mc0 = T.mcap(tok);
    tok.cap = Math.max(tok.cap, mc0 * (1.1 + Math.min(3, reach / 4000)) * T.rnd(0.8, 1.3));
  } else {
    tok.flow = (tok.flow || 0) - Math.min(12, reach / 2500);
    tok.boost = Math.max(0, tok.boost - 0.03 - reach / 200000);
  }
  const mc = T.mcap(tok);
  pr.calls.push({ tok: tokId, tk: tok.ticker, img: tok.img, side, text, mc, peak: mc, low: mc, t: S.time, reach: Math.round(reach), done: false });
  if (pr.calls.length > 200) pr.calls.splice(0, pr.calls.length - 200);
  pr.lastCall = S.time;
  S.calls.push({ k: 'you', tok: tokId, tk: tok.ticker, img: tok.img, mc, peak: mc, t: S.time, side });
  if (S.calls.length > 40) S.calls.splice(0, S.calls.length - 40);
  T.post(S, tok, 'you', (side === 'bull' ? '🟢 ' : '🔴 ') + text);
  if (T.tweet) T.tweet(S, { kind: 'call', who: { n: pr.handle.slice(1), h: pr.handle, img: pr.img, v: pr.followers > 50000 }, text: `$${tok.ticker} ${text}`, tok: tok.id });
  const replies = Math.min(3, Math.floor(reach / 150) + (Math.random() < 0.5 ? 1 : 0));
  for (let i = 0; i < replies; i++) {
    T.post(S, tok, null, side === 'bull'
      ? T.pick([`aped from ${pr.handle}'s call`, `following ${pr.handle} on this`, `${pr.handle} what's your target?`, `${pr.handle} you sure about this one?`, 'in 🫡'])
      : T.pick([`${pr.handle} why bearish?`, `${pr.handle} spreading fud?`, 'ok I am out', `${pr.handle} might be right`, 'jeets incoming']));
  }
  if (reach > 2000) T.news(S, `🗣 ${pr.handle} (you, ${T.num(pr.followers, 0)} followers) posted a ${side === 'bull' ? 'bullish' : 'bearish'} take on $${tok.ticker}`, tok.id, 'info');
  if (spam) T.repChange(S, -1, -0.01, 0, 'Posting calls too often looks like spam');
  p.xp += 5;
  return reach;
};

const settleMyCall = (S, c) => {
  const pr = S.player.profile, tok = S.tokens[c.tok];
  const up = c.peak / c.mc, dn = c.low / c.mc;
  const rugged = tok && ((tok.devSold && tok.devSoldAt > c.t && tok.creator !== 'you') || tok.lpPulled || tok.frozen);
  let res, d = 0, pct = 0, flat = 0;
  if (c.side === 'bull') {
    if (up >= 1.8) { res = 'great'; d = 7; pct = 0.15; flat = 40; }
    else if (up >= 1.2) { res = 'good'; d = 4; pct = 0.08; flat = 15; }
    else if (dn <= 0.4 && up < 1.1) { res = 'bad'; d = -3; pct = -0.04; }
    else { res = 'flat'; d = 1; pct = 0.02; flat = 3; }
    if (rugged && up < 1.2) { res = 'rug'; d = -2; pct = -0.03; flat = 0; }
  } else {
    if (dn <= 0.75) { res = 'good'; d = 4; pct = 0.06; flat = 10; }
    else if (up >= 1.8) { res = 'bad'; d = -2; pct = -0.03; }
    else { res = 'flat'; d = 1; pct = 0.01; }
  }
  if (c.dumped && d > 0) { d = 0; pct = 0; flat = 0; } // no credit for a call you dumped on
  c.done = true; c.result = res;
  const what = c.side === 'bull' ? `peaked at ${up.toFixed(2)}×` : `bottomed at ${dn.toFixed(2)}×`;
  const label = { great: 'Great call', good: 'Good call', bad: 'Bad call', flat: 'Call settled', rug: 'You called a rug' }[res];
  if (d || pct) T.repChange(S, d, pct, flat, `${label} on $${c.tk}: ${what}`);
  if (tok && (res === 'great' || res === 'good')) T.post(S, tok, null, T.pick([`${pr.handle} called it 🔥`, `respect to ${pr.handle} for this one`, `${pr.handle} is cooking`]));
  if (tok && (res === 'bad' || res === 'rug')) T.post(S, tok, null, T.pick([`${pr.handle}'s calls are trash`, `unfollowing ${pr.handle}`, `thanks for the exit liquidity ${pr.handle}`]));
};

// selling a coin right after telling your followers to buy it
T.onPlayerSell = (S, tok, pnl, mult) => {
  const pr = S.player.profile;
  const c = pr.calls.slice().reverse().find(x => x.tok === tok.id && x.side === 'bull' && !x.dumped && S.time - x.t < 300);
  if (c) {
    c.dumped = true;
    T.repChange(S, -8, -0.12, 0, `Sold $${tok.ticker} minutes after calling it — your followers noticed`);
    T.post(S, tok, null, T.pick([`${pr.handle} dumped on their followers 🤡`, `${pr.handle} called it and sold, classic`, 'caller dumped on us']));
    if (pr.followers > 1000) T.news(S, `🤡 ${pr.handle} sold $${tok.ticker} right after calling it`, tok.id, 'bad');
  } else if (pnl >= 1 && mult >= 2) {
    T.repChange(S, 3, 0.04, 15, `Big win on $${tok.ticker} (${mult.toFixed(1)}×) — people noticed`);
  } else if (pnl >= 0.2 && mult >= 1.3) {
    T.repChange(S, 1, 0.01, 3, `Profitable trade on $${tok.ticker} (${mult.toFixed(1)}×)`);
  }
};

T.profileStep = (S, dt) => {
  const p = S.player, pr = p.profile;
  for (const c of pr.calls) {
    if (c.done) continue;
    const tok = S.tokens[c.tok];
    if (tok) { const mc = T.mcap(tok); c.peak = Math.max(c.peak, mc); c.low = Math.min(c.low, mc); }
    // judged after 15 min, or as soon as the call clearly worked
    const hit = c.side === 'bull' ? c.peak / c.mc >= 1.8 : c.low / c.mc <= 0.75;
    if (S.time - c.t >= 900 || hit || !tok || (tok.status === 'dead' && S.time - c.t > 300)) settleMyCall(S, c);
  }
  // a damaged reputation slowly recovers while you stay clean (up to 50)
  if (p.rep < 50) p.rep = Math.min(50, p.rep + 0.01 * dt);
  // organic growth (or decline) driven by reputation
  if (S.time - pr.lastOrganic >= 60) {
    pr.lastOrganic = S.time;
    pr.fAcc += pr.followers * 0.003 * (p.rep - 45) / 55 + (p.rep > 50 ? T.rnd(0, 1.5) : 0);
    const whole = Math.trunc(pr.fAcc);
    if (whole) { pr.followers = Math.max(0, pr.followers + whole); pr.fAcc -= whole; }
  }
  // callers gain or lose followers and reputation from their calls
  for (const c of S.calls) {
    if (c.k === 'you' || c.done || S.time - c.t < 1800) continue;
    c.done = true;
    const k = S.kols.find(x => x.id === c.k);
    if (!k) continue;
    const up = c.peak / c.mc;
    k.n++;
    if (up >= 1.5) { k.hits++; k.f = Math.round(k.f * 1.05); k.rep = Math.min(100, k.rep + 2); }
    else if (up < 1.15) { k.f = Math.round(k.f * 0.97); k.rep = Math.max(0, k.rep - 2); }
  }
};

// ---------- test tools (profile sandbox) ----------
T.devTool = (S, kind) => {
  const p = S.player, pr = p.profile;
  const ev = {
    rep10: () => T.repChange(S, 10, 0, 0, '[test] +10 reputation'),
    repm10: () => T.repChange(S, -10, 0, 0, '[test] −10 reputation'),
    rep0: () => T.repChange(S, -p.rep, 0, 0, '[test] reputation set to 0'),
    rep50: () => T.repChange(S, 50 - p.rep, 0, 0, '[test] reputation set to 50'),
    rep100: () => T.repChange(S, 100 - p.rep, 0, 0, '[test] reputation set to 100'),
    f1k: () => T.repChange(S, 0, 0, 1000, '[test] +1,000 followers'),
    f10k: () => T.repChange(S, 0, 0, 10000, '[test] +10,000 followers'),
    f100k: () => T.repChange(S, 0, 0, 100000, '[test] +100,000 followers'),
    fhalf: () => T.repChange(S, 0, -0.5, 0, '[test] lost half of your followers'),
    freset: () => T.repChange(S, 0, 0, 120 - pr.followers, '[test] followers reset to 120'),
    great: () => T.repChange(S, 7, 0.15, 40, '[test] Great call: peaked at 2.4×'),
    bad: () => T.repChange(S, -3, -0.04, 0, '[test] Bad call: bottomed at 0.35×'),
    dump: () => T.repChange(S, -8, -0.12, 0, '[test] Sold minutes after calling it — your followers noticed'),
    grad: () => T.repChange(S, 15, 0.15, 50, '[test] Your coin graduated'),
    rug: () => T.repChange(S, -30, -0.4, 0, '[test] You pulled liquidity (rugpull)'),
    sol10: () => { p.sol += 10; T.notify(S, '[test] +10 SOL added', 'good'); },
    sol100: () => { p.sol += 100; T.notify(S, '[test] +100 SOL added', 'good'); },
    cd: () => { pr.lastCall = -999; T.notify(S, '[test] Call cooldown cleared', 'good'); },
    settle: () => { let n = 0; for (const c of pr.calls) if (!c.done) { c.t = S.time - 1800; n++; } T.profileStep(S, 0); T.notify(S, `[test] Settled ${n} open call${n === 1 ? '' : 's'}`, 'info'); },
  }[kind];
  if (!ev) throw Error('Unknown test action.');
  ev();
};

T.leaderboard = S => {
  const p = S.player, pr = p.profile;
  const mine = pr.calls.filter(c => c.done && c.side === 'bull');
  const rows = S.kols.map(k => ({ id: k.id, h: k.h, img: k.img, f: k.f, rep: k.rep, hit: k.n ? k.hits / k.n : null, n: k.n }));
  rows.push({ id: 'you', h: pr.handle, img: pr.img, f: pr.followers, rep: p.rep, hit: mine.length ? mine.filter(c => c.result === 'great' || c.result === 'good').length / mine.length : null, n: pr.calls.length, you: true });
  return rows.sort((a, b) => b.f - a.f);
};
