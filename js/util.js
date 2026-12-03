'use strict';
// ---------- shared namespace + helpers ----------
const T = (typeof window !== 'undefined' ? window : globalThis).T = {};

T.rnd = (a, b) => a + Math.random() * (b - a);
T.ri = (a, b) => Math.floor(T.rnd(a, b + 1));
T.pick = arr => arr[Math.floor(Math.random() * arr.length)];
T.chance = p => Math.random() < p;
T.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
T.gauss = () => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
T.logn = (mu, sigma) => Math.exp(mu + sigma * T.gauss());
T.weighted = (items, w) => {
  let total = 0;
  const ws = items.map(i => { const x = Math.max(0, w(i)); total += x; return x; });
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
};
T.uid = p => p + Math.random().toString(36).slice(2, 9);

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
T.addr = (suffix = '') => {
  let s = '';
  for (let i = 0; i < 44 - suffix.length; i++) s += B58[Math.floor(Math.random() * 58)];
  return s + suffix;
};
T.short = a => a.slice(0, 4) + '…' + a.slice(-4);

// ---------- formatting ----------
T.num = (n, d = 2) => {
  if (!isFinite(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(d) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(d) + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(d) + 'K';
  if (a >= 100) return n.toFixed(0);
  if (a >= 1) return n.toFixed(d);
  if (a === 0) return '0';
  return n.toPrecision(3);
};
T.sol = (n, d) => {
  if (!isFinite(n)) return '—';
  const a = Math.abs(n);
  if (d === undefined) d = a >= 1000 ? 0 : a >= 10 ? 2 : a >= 0.01 ? 3 : 5;
  if (a >= 1e4) return T.num(n, 2);
  return n.toFixed(d);
};
const SUB = '₀₁₂₃₄₅₆₇₈₉';
T.price = p => {
  if (!(p > 0)) return '0';
  if (p >= 0.001) return p.toPrecision(4);
  const s = p.toExponential(3); // e.g. 2.796e-8
  const [m, e] = s.split('e');
  const zeros = -parseInt(e, 10) - 1;
  const digits = m.replace('.', '').slice(0, 4);
  return '0.0' + String(zeros).split('').map(c => SUB[+c]).join('') + digits;
};
T.pct = (x, d = 1) => {
  if (!isFinite(x)) return '—';
  const v = x * 100;
  const s = Math.abs(v) >= 1000 ? T.num(v, 1) : v.toFixed(d);
  return (v > 0 ? '+' : '') + s + '%';
};
// dollar amounts: $950, $4.2K, $61K, $1.25M
T.usd = v => {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v);
  const s = a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K' : a.toFixed(0);
  return (v < 0 ? '-' : '') + '$' + s;
};
T.cls = x => (x > 0.0005 ? 'up' : x < -0.0005 ? 'down' : 'flat');
T.dur = sec => {
  sec = Math.max(0, Math.floor(sec));
  if (sec < 60) return sec + 's';
  if (sec < 3600) return Math.floor(sec / 60) + 'm';
  if (sec < 86400) return Math.floor(sec / 3600) + 'h ' + Math.floor((sec % 3600) / 60) + 'm';
  return Math.floor(sec / 86400) + 'd ' + Math.floor((sec % 86400) / 3600) + 'h';
};
T.clock = sec => {
  const day = Math.floor(sec / 86400) + 1;
  const s = Math.floor(sec % 86400);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `Day ${day} · ${hh}:${mm}:${ss}`;
};
T.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- content generation ----------
T.NARRATIVES = {
  animals: { label: 'Animals', emoji: ['🐶', '🐱', '🐸', '🐹', '🐧', '🦦', '🐐', '🦫', '🐒', '🦆', '🐻', '🦭'],
    base: ['Dog', 'Cat', 'Frog', 'Hamster', 'Penguin', 'Otter', 'Goat', 'Capybara', 'Monkey', 'Duck', 'Bear', 'Seal', 'Pug', 'Shiba', 'Kitten', 'Possum'] },
  ai: { label: 'AI agents', emoji: ['🤖', '🧠', '👾', '💾', '🛰️', '🔮'],
    base: ['Agent', 'Neural', 'Sentient', 'Bot', 'Oracle', 'Cortex', 'Synapse', 'Prompt', 'Model', 'Daemon', 'Copilot', 'Matrix'] },
  internet: { label: 'Internet memes', emoji: ['😂', '🗿', '💀', '🤡', '😤', '🫠', '👁️', '🧃'],
    base: ['Cope', 'Ratio', 'Based', 'Vibes', 'Touch Grass', 'NPC', 'Rizz', 'Chad', 'Copium', 'Bruh', 'Main Character', 'Skill Issue', 'Gigabrain', 'Lore'] },
  food: { label: 'Food', emoji: ['🍕', '🍔', '🌮', '🍩', '🥐', '🍜', '🧀', '🥓', '🍌'],
    base: ['Pizza', 'Burger', 'Taco', 'Donut', 'Croissant', 'Ramen', 'Cheese', 'Bacon', 'Banana', 'Nugget', 'Pickle', 'Toast'] },
  space: { label: 'Space', emoji: ['🚀', '🌕', '🪐', '☄️', '👽', '🌌', '⭐'],
    base: ['Moon', 'Rocket', 'Comet', 'Alien', 'Galaxy', 'Nebula', 'Orbit', 'Saturn', 'Meteor', 'Astro', 'Mars', 'Pulsar'] },
  gaming: { label: 'Gaming', emoji: ['🎮', '🕹️', '⚔️', '🏆', '🎲', '🧙'],
    base: ['Pixel', 'Boss', 'Loot', 'Speedrun', 'Respawn', 'Noob', 'Quest', 'Combo', 'Glitch', 'Arcade', 'Wizard', 'Goblin'] },
};
T.NARR_KEYS = Object.keys(T.NARRATIVES);
const PREFIX = ['Baby', 'Mega', 'Super', 'Tiny', 'Based', 'Sad', 'Angry', 'Fat', 'Turbo', 'Golden', 'Dark', 'Lil', 'King', 'Sir', 'Captain', 'Smol', 'Giga', 'Retro', 'Crypto', 'Sleepy', 'Lucky', 'Wet', 'Space', 'Cyber'];
const SUFFIX = ['Inu', 'Coin', 'Cat', 'Wif Hat', 'On Sol', 'Classic', '2.0', 'Army', 'Club', 'Mania', 'Verse', 'DAO', 'Moon', 'King', 'Gang'];

T.genToken = narrative => {
  const n = T.NARRATIVES[narrative];
  const base = T.pick(n.base);
  let name;
  const r = Math.random();
  if (r < 0.35) name = T.pick(PREFIX) + ' ' + base;
  else if (r < 0.6) name = base + ' ' + T.pick(SUFFIX);
  else if (r < 0.75) name = T.pick(PREFIX) + ' ' + base + ' ' + T.pick(SUFFIX);
  else name = base;
  const words = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean);
  let ticker;
  if (words.length === 1) ticker = words[0].slice(0, T.ri(3, 6));
  else if (Math.random() < 0.5) ticker = words.map(w => w[0]).join('') + words[words.length - 1].slice(1, 3);
  else ticker = words[words.length - 1].slice(0, 5);
  ticker = ticker.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (!/[A-Z]/.test(ticker)) ticker = words[0].slice(0, 5).toUpperCase();
  const desc = T.pick([
    `The most ${T.pick(['based', 'wholesome', 'unhinged', 'cursed', 'legendary'])} ${base.toLowerCase()} on chain.`,
    `${name} is here to ${T.pick(['save', 'eat', 'ratio', 'take over', 'vibe with'])} the timeline.`,
    `No roadmap. No promises. Just ${base.toLowerCase()}.`,
    `Community owned. Dev is ${T.pick(['asleep', 'a ' + base.toLowerCase(), 'locked in', 'touching grass'])}.`,
    `${T.pick(['1B supply', 'Fair launch', 'Stealth launch', 'CTO incoming'])}. ${T.pick(['LFG', 'Send it', 'We ride at dawn', 'Do not fade'])}.`,
    '',
  ]);
  return { name, ticker, emoji: T.pick(n.emoji), img: T.pickImg(base, narrative), desc, hue: T.ri(0, 359) };
};

const CHAT = {
  bull: ['LFG 🚀', 'still early', 'chart looks clean', 'this is going to send', 'just aped in', 'higher lows, nice', 'dev based', 'holding till 10x', 'we are so back', 'next leg up loading', 'cto vibes, love it', 'volume picking up 👀', 'send it', 'who else here from the start?', 'buying every dip'],
  bear: ['dumping hard', 'who is selling??', 'paper hands everywhere', 'this is cooked', 'rip', 'top was in', 'bag holders assemble', 'support broken', 'why did I buy the top', 'exit liquidity again'],
  neutral: ['any socials?', 'what is the narrative here?', 'gm', 'chart?', 'how many holders?', 'is dev still in?', 'ser when graduation', 'nice meme', 'just watching for now', 'dyor', 'whats the play'],
  rug: ['DEV SOLD', 'rugged lmao', 'dev dumped everything', 'classic rug', 'bundle wallets all sold', 'gg', 'I knew it'],
  grad: ['WE GRADUATED 🎓', 'pool is live!!', 'migration done, LFG', 'raydium-style pool, finally'],
  whale: ['whale just bought 🐋', 'big buy wow', 'someone is loading up', 'smart money in'],
};
T.chat = mood => T.pick(CHAT[mood] || CHAT.neutral);

// ---------- coin images (real photos, CC0 / public domain, see img/credits.json) ----------
T.slug = k => k.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
T.narrImages = narr => T.NARRATIVES[narr].base.flatMap(b => T.IMAGES[T.slug(b)] || []);
T.pickImg = (base, narr) => {
  const own = T.IMAGES[T.slug(base)];
  if (own && own.length) return T.pick(own);
  const pool = narr ? T.narrImages(narr) : [];
  return T.pick(pool.length ? pool : T.ALLIMG);
};
// older saves and custom names: find the best matching image from the coin's name
T.tokImg = tok => {
  if (!tok.img) {
    const words = tok.name.toLowerCase();
    const key = Object.keys(T.IMAGES).sort((a, b) => b.length - a.length).find(k => words.includes(k.replace(/-/g, ' ')));
    tok.img = key ? T.pick(T.IMAGES[key]) : T.pickImg('', tok.narrative);
  }
  return tok.img.startsWith('data:') ? tok.img : 'img/' + tok.img;
};
T.imgSrc = img => !img ? '' : img.startsWith('data:') ? img : 'img/' + img;
