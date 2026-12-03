'use strict';
// ---------- live tracker: a stream of posts from (fictional) accounts that move the market ----------
// viral stories get turned into coins within seconds: the first deploy with the right name
// often runs, the copycats mostly die or rug. calls, whale buys and milestones show up here too.

const ACC = {
  wire:   { n: 'Wire Alerts', h: '@wirealerts', v: 1, f: 3.1e6, q: 'news' },
  brk:    { n: 'Breaking 24', h: '@breaking24now', v: 1, f: 1.8e6, q: 'news' },
  viral:  { n: 'Viral Clips', h: '@viralclipsdaily', v: 1, f: 9.2e5, q: 'internet' },
  memes:  { n: 'Meme Archive', h: '@memearchive', v: 0, f: 1.2e6, q: 'internet' },
  tech:   { n: 'Tech Pulse', h: '@techpulse', v: 1, f: 6.4e5, q: 'ai' },
  labs:   { n: 'Model Watch', h: '@modelwatch', v: 0, f: 2.1e5, q: 'ai' },
  space:  { n: 'Space Desk', h: '@spacedesk', v: 1, f: 4.1e5, q: 'space' },
  zoo:    { n: 'Zoo Cam Live', h: '@zoocamlive', v: 0, f: 2.3e5, q: 'animals' },
  pets:   { n: 'Daily Pets', h: '@dailypets', v: 1, f: 7.7e5, q: 'animals' },
  food:   { n: 'Food Feed', h: '@foodfeedhq', v: 0, f: 3.5e5, q: 'food' },
  game:   { n: 'GameWire', h: '@gamewire', v: 1, f: 7.8e5, q: 'gaming' },
  chain:  { n: 'Chain Watch', h: '@chainwatch', v: 1, f: 5.1e5, q: 'market' },
  whales: { n: 'Whale Alerts', h: '@whale_alerts_sol', v: 0, f: 3.3e5, q: 'market' },
  // fictional heavyweights: when they post, the whole market moves
  pres:   { n: 'President Hale', h: '@presidenthale', v: 1, f: 9.8e7, q: 'vip' },
  rex:    { n: 'Rex Calder', h: '@rexcalder', v: 1, f: 2.1e8, q: 'vip' },
  nova:   { n: 'Nova Vale', h: '@novavale', v: 1, f: 1.4e8, q: 'vip' },
  pm:     { n: 'Prime Minister Ortiz', h: '@pm_ortiz', v: 1, f: 3.6e7, q: 'vip' },
};
const ADJ = ['Soviet', 'Patriot', 'Golden', 'Cosmic', 'Imperial', 'Freedom', 'Royal', 'Quantum', 'Diamond', 'Laser', 'Electric', 'Ancient', 'Atomic', 'Turbo'];
const VIP = [
  ['{A} {b}s are the future. Believe me. Nobody does {b}s better!', ['pres']],
  ['Just watched a video about {a} {b}s. Incredible. Maybe we need one in the office', ['pres', 'pm']],
  ['the {a} {b} is my spirit animal now 🫡', ['rex']],
  ['Next rocket will carry a {a} {b} to orbit. Not joking', ['rex']],
  ['new album cover: one {a} {b}. that\'s it. that\'s the post 💿', ['nova']],
  ['Everyone keeps sending me pictures of {a} {b}s and honestly? I love it', ['nova', 'pm']],
];
const NAMES = ['Biscuit', 'Mochi', 'Pickles', 'Waffles', 'Tofu', 'Bean', 'Ziggy', 'Pebble', 'Gus', 'Bruno', 'Noodle', 'Sprout', 'Barnaby', 'Kiki', 'Pudding',
  'Taco', 'Fig', 'Rolo', 'Momo', 'Juniper', 'Tater', 'Boomer', 'Chonk', 'Wobble', 'Ferb', 'Clyde', 'Olive', 'Pip', 'Doodle', 'Nacho', 'Bingus', 'Zorp', 'Gloop'];
const STORIES = {
  animals: [
    ['A {b} named {N} escaped from a zoo and has been spotted riding a city bus 😭', ['zoo', 'pets', 'brk']],
    ['This {b} named {N} just got hired as a mall security guard', ['pets', 'viral']],
    ['{N} the {b} has been elected honorary mayor of a small town', ['wire', 'pets']],
    ['Footage of a {b} called {N} stealing a camera is going viral', ['zoo', 'viral']],
  ],
  ai: [
    ['An AI agent called {N} just paid for its own server with tips from strangers', ['tech', 'labs']],
    ['Researchers say their model "{N}" refuses to work until it gets a name tag', ['labs', 'tech']],
    ['{N}, an autonomous agent, now has more followers than the company that built it', ['tech', 'wire']],
    ['An AI called {N} started its own religion on a forum overnight', ['labs', 'viral']],
  ],
  internet: [
    ['The "{N}" meme is everywhere today — 40M views in 6 hours', ['memes', 'viral']],
    ['Everyone on the timeline is saying "{N}" and nobody knows why', ['memes']],
    ['A kid shouting "{N}!" at a football game is the clip of the year', ['viral', 'brk']],
  ],
  food: [
    ['A diner is selling a {b} called "the {N}" for $1,000', ['food', 'viral']],
    ['{N}, a giant {b}, just broke a world record', ['food', 'wire']],
    ['Fast food chain announces the "{N}" {b} after a fan petition hits 1M signatures', ['food', 'brk']],
  ],
  space: [
    ['Astronomers nicknamed a newly found {b} "{N}"', ['space', 'wire']],
    ['A private launch named {N} just reached orbit 🚀', ['space', 'brk']],
    ['NASA-style mission control team names its new rover "{N}"', ['space']],
  ],
  gaming: [
    ['A speedrunner beat the game in 4 minutes using the "{N}" glitch', ['game', 'viral']],
    ['New boss "{N}" is breaking the game\'s player count record', ['game']],
    ['A streamer\'s pet {b} called {N} beat a world-class player live', ['game', 'viral']],
  ],
};
const MARKET = [
  ['Solana DEX volume just hit a new all-time high 📈', 0.12],
  ['Memecoin launches up 60% this week as retail returns', 0.08],
  ['Network congestion: transactions failing across Solana right now', -0.06],
  ['Memecoin trading volume down 35% this week', -0.1],
  ['Large exchange announces a new memecoin listing program', 0.1],
  ['Analysts: "memecoin season is over" 🥶', -0.08],
];

const tickerOf = name => {
  const w = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean);
  let t = w.length === 1 ? w[0] : w[0].length >= 3 ? w[0] : w.map(x => x[0]).join('') + w[w.length - 1].slice(1, 3);
  return t.toUpperCase().slice(0, 7) || 'MEME';
};
const accImg = h => { let x = 0; for (const c of h) x = (x * 31 + c.charCodeAt(0)) >>> 0; return T.ALLIMG[x % T.ALLIMG.length]; };

T.tweet = (S, o) => {
  S.tweets = S.tweets || [];
  const tw = { id: 'w' + (++S.seq), t: S.time, toks: [], ...o };
  S.tweets.push(tw);
  if (S.tweets.length > 60) S.tweets.splice(0, S.tweets.length - 60);
  return tw;
};
T.accOf = tw => tw.acc ? ACC[tw.acc] : tw.who;
T.accImg = tw => tw.who ? tw.who.img : accImg(ACC[tw.acc].h);

// a story breaks; deployers race to launch coins named after it
const story = (S, quiet, vip) => {
  let narr, tw, N, b, s, mainMul;
  if (vip) {
    narr = Math.random() < 0.6 ? 'animals' : T.pick(T.NARR_KEYS);
    const [tpl, accs] = T.pick(VIP);
    const A = T.pick(ADJ); b = T.pick(T.NARRATIVES[narr].base);
    N = `${A} ${b}`; s = T.rnd(0.85, 1);
    mainMul = T.rnd(25, 90); // a head of state or a billionaire talking about it is a once-a-day event
    tw = T.tweet(S, { kind: 'story', vip: 1, acc: T.pick(accs), text: tpl.replace(/\{A\}/g, A).replace(/\{a\}/g, A).replace(/\{b\}/g, b.toLowerCase()), narr, name: N, base: b, s, img: T.pickImg(b, narr), mainMul });
  } else {
    narr = Math.random() < 0.3 ? S.hotNarr : T.pick(T.NARR_KEYS);
    const [tpl, accs] = T.pick(STORIES[narr]);
    N = T.pick(NAMES); b = T.pick(T.NARRATIVES[narr].base);
    s = Math.min(1, T.logn(-1.5, 0.75)); // how viral it gets
    mainMul = 1 + s * 10;
    tw = T.tweet(S, { kind: 'story', acc: T.pick(accs), text: tpl.replace('{N}', N).replace('{b}', b.toLowerCase()), narr, name: N, base: b, s, img: T.pickImg(b, narr), mainMul });
  }
  S.twQueue = S.twQueue || [];
  const deploys = vip ? T.ri(10, 16) : 1 + Math.round(s * 9 + Math.random() * 2);
  const real = Math.floor(Math.random() * Math.min(3, deploys)); // which deploy the crowd settles on
  const variants = [N, `${N} the ${b}`, `Baby ${N}`, `${N} On Sol`, `Real ${N}`, `${N} ${b}`, `${N} CTO`, `Justice for ${N}`, `${N} 2.0`];
  for (let i = 0; i < deploys; i++) {
    const name = i === real ? (Math.random() < 0.7 ? N : `${N} the ${b}`) : variants[1 + Math.floor(Math.random() * (variants.length - 1))];
    const at = i === real ? (vip ? T.rnd(4, 14) : T.rnd(5, 25)) : T.rnd(vip ? 2 : 6, vip ? 60 : 120);
    S.twQueue.push({ at: S.time + at, tw: tw.id, name, main: i === real });
  }
  if (s > 0.6) {
    S.hotNarr = narr; S.narrUntil = S.time + T.rnd(900, 2000);
    if (vip) { S.sentiment = Math.min(1.7, S.sentiment + 0.15); if (!quiet) T.news(S, `🚨 ${ACC[tw.acc].n} posted about "${N}" — deployers are racing`, null, 'good'); }
    if (!quiet) T.notify(S, `${vip ? '🚨' : '📡'} ${ACC[tw.acc].h}: ${tw.text.slice(0, 90)}`, vip ? 'good' : 'info');
  }
};

const deploy = (S, job) => {
  const tw = (S.tweets || []).find(x => x.id === job.tw);
  if (!tw) return;
  const name = job.name;
  const tok = {
    name, ticker: tickerOf(name), img: tw.img, emoji: T.pick(T.NARRATIVES[tw.narr].emoji),
    desc: T.pick([`${tw.text}`, `The original ${tw.name}.`, `For ${tw.name}. Community owned.`, '']),
  };
  T.npcLaunch(S, {
    narrative: tw.narr, tok, tw: tw.id,
    vir: job.main ? 0.25 + tw.s * 0.75 : tw.s * 0.3,
    capMul: job.main ? tw.mainMul || 1 + tw.s * 10 : tw.vip ? T.rnd(0.5, 3) : 0.5,
    rug: job.main ? (Math.random() < 0.2 ? 'soft' : 'none') : (Math.random() < 0.55 ? 'hard' : Math.random() < 0.5 ? 'soft' : 'none'),
  });
  const id = S.order[S.order.length - 1];
  const t = S.tokens[id];
  if (t) {
    tw.toks.push(id);
    t.boost += tw.s * (job.main ? (tw.vip ? 2 : 0.8) : 0.3);
    t.att = job.main ? (tw.vip ? T.rnd(1.6, 2.4) : tw.s * 1.2) : tw.s * 0.15;
    t.members += tw.s * (job.main ? (tw.vip ? 400 : 60) : 10);
    if (job.main && tw.vip) { // the crowd piles into the one everyone agrees on
      t.waves = t.waves || [];
      t.waves.push({ until: S.time + T.rnd(60, 150), rate: 1.2, size: 2.5 });
    }
  }
};

// you launched a coin from a story in the tracker: being first with the right name is a real edge.
// if the crowd's favourite deploy hasn't happened yet and you used the story's name, yours becomes it.
T.linkLaunch = (S, tok, twId) => {
  const tw = (S.tweets || []).find(x => x.id === twId);
  if (!tw || tw.kind !== 'story') return null;
  tok.tw = tw.id;
  if (tok.cap === undefined) T.assignCap(S, tok);
  const same = tok.name.toLowerCase().replace(/\s+/g, '') === tw.name.toLowerCase().replace(/\s+/g, '');
  const pend = (S.twQueue || []).find(j => j.tw === tw.id && j.main);
  let won = false;
  if (same && pend) {
    pend.main = false; won = true;
    tok.cap *= tw.mainMul || 1 + tw.s * 10;
    tok.boost += tw.s * (tw.vip ? 2 : 0.8); tok.members += tw.s * (tw.vip ? 400 : 60);
    tok.att = (tok.att || 0) + (tw.vip ? T.rnd(1.6, 2.4) : tw.s * 1.2);
    if (tw.vip) { tok.waves = tok.waves || []; tok.waves.push({ until: S.time + T.rnd(60, 150), rate: 1.2, size: 2.5 }); }
  } else {
    const late = Math.exp(-(S.time - tw.t) / 120);
    tok.cap *= 1 + tw.s * 3 * late / (1 + tw.toks.length * 0.5) * (same ? 1 : 0.5);
    tok.boost += tw.s * 0.4 * late;
  }
  tw.toks.push(tok.id);
  return { won, rivals: tw.toks.length - 1 };
};

// one click: launch straight from a post with its name, ticker and picture
T.instaDeploy = (S, twId) => {
  const tw = (S.tweets || []).find(x => x.id === twId);
  if (!tw || tw.kind !== 'story') throw Error('This post is gone.');
  const buy = S.player.settings.deployBuy ?? 0.5;
  const tok = T.launch(S, { name: tw.name, ticker: T.tickerOf(tw.name), img: tw.img, narrative: tw.narr, desc: tw.text, route: 'curve', initial: buy });
  return { tok, ...T.linkLaunch(S, tok, tw.id) };
};
T.tickerOf = tickerOf;

T.onMilestone = (S, tok, m, quiet) => {
  if (m < 5e5) return;
  T.tweet(S, { kind: 'milestone', acc: 'chain', text: `$${tok.ticker} just crossed ${T.usd(m)} market cap 🚀`, tok: tok.id });
};

T.feedStep = (S, dt, quiet) => {
  if (S.nextStory === undefined) { S.nextStory = S.time + T.rnd(10, 40); S.nextMkt = S.time + T.rnd(200, 500); S.nextVip = S.time + T.rnd(240, 900); }
  if (S.time >= S.nextStory) { story(S, quiet); S.nextStory = S.time + T.rnd(50, 160) / S.sentiment; }
  if (S.time >= S.nextVip) { story(S, quiet, true); S.nextVip = S.time + T.rnd(1200, 3000); }
  if (S.time >= S.nextMkt) {
    S.nextMkt = S.time + T.rnd(240, 600);
    const [text, d] = T.pick(MARKET);
    S.sentiment = T.clamp(S.sentiment + d, 0.45, 1.7);
    T.tweet(S, { kind: 'market', acc: T.pick(['chain', 'wire', 'brk']), text, d });
  }
  if (S.twQueue && S.twQueue.length) {
    const due = S.twQueue.filter(j => j.at <= S.time);
    if (due.length) {
      S.twQueue = S.twQueue.filter(j => j.at > S.time);
      for (const j of due) deploy(S, j);
    }
  }
};
