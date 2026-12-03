'use strict';
// ---------- canvas charts ----------
const COL = { up: '#2fd47a', down: '#ff4d6a', grid: 'rgba(255,255,255,0.06)', text: '#8b93a7', line: '#c8ff3d', you: '#ffd23f' };

const fitCanvas = cv => {
  const r = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(r.height));
  if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
};

T.aggregate = (arr, factor, iv) => {
  if (factor === 1) return arr;
  const out = [];
  const span = iv * factor;
  for (const c of arr) {
    const t0 = Math.floor(c[0] / span) * span;
    const last = out[out.length - 1];
    if (!last || last[0] !== t0) out.push([t0, c[1], c[2], c[3], c[4], c[5]]);
    else { last[2] = Math.max(last[2], c[2]); last[3] = Math.min(last[3], c[3]); last[4] = c[4]; last[5] += c[5]; }
  }
  return out;
};

const hhmm = (t, secs) => {
  const s = Math.floor(t % 86400);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0'), mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  return secs ? `${hh}:${mm}:${String(s % 60).padStart(2, '0')}` : `${hh}:${mm}`;
};

T.drawCandles = (cv, all, o) => {
  const { ctx, w, h } = fitCanvas(cv);
  ctx.clearRect(0, 0, w, h);
  const padR = 62, padB = 20, padT = 10;
  const plotW = w - padR, volH = Math.round((h - padB) * 0.16), plotH = h - padB - volH - padT - 4;
  const cw = o.zoom || 8;
  const fm = o.fmt || (v => T.num(v, 1));
  const n = Math.max(5, Math.floor(plotW / cw));
  const data = all.slice(-n);
  if (!data.length) return;
  let lo = Infinity, hi = -Infinity, vmax = 0;
  for (const c of data) { lo = Math.min(lo, c[3]); hi = Math.max(hi, c[2]); vmax = Math.max(vmax, c[5]); }
  if (hi - lo < hi * 0.02) { hi *= 1.01; lo *= 0.99; }
  const pad = (hi - lo) * 0.08; hi += pad; lo = Math.max(0, lo - pad);
  const y = v => padT + (1 - (v - lo) / (hi - lo)) * plotH;
  const x0 = plotW - data.length * cw;
  const xc = i => x0 + i * cw + cw / 2;

  // grid + y labels
  ctx.font = '11px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 5; i++) {
    const v = lo + (hi - lo) * i / 5, yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
    ctx.fillStyle = COL.text; ctx.fillText(fm(v), plotW + 6, yy);
  }
  // x labels
  ctx.textBaseline = 'alphabetic';
  const every = Math.max(1, Math.round(110 / cw));
  for (let i = data.length - 1; i >= 0; i -= every) {
    const xx = xc(i);
    if (xx < 20) break;
    ctx.fillStyle = COL.text; ctx.textAlign = 'center';
    ctx.fillText(hhmm(data[i][0], o.iv < 60), xx, h - 5);
    ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(Math.round(xx) + 0.5, padT); ctx.lineTo(Math.round(xx) + 0.5, h - padB); ctx.stroke();
  }
  ctx.textAlign = 'left';
  // candles + volume
  const bw = Math.max(1, Math.floor(cw * 0.7));
  data.forEach((c, i) => {
    const up = c[4] >= c[1];
    ctx.fillStyle = ctx.strokeStyle = up ? COL.up : COL.down;
    const xx = Math.round(xc(i));
    ctx.beginPath(); ctx.moveTo(xx + 0.5, y(c[2])); ctx.lineTo(xx + 0.5, y(c[3])); ctx.stroke();
    const top = y(Math.max(c[1], c[4])), bot = y(Math.min(c[1], c[4]));
    ctx.fillRect(xx - Math.floor(bw / 2), top, bw, Math.max(1, bot - top));
    if (vmax > 0 && c[5] > 0) {
      ctx.globalAlpha = 0.35;
      const vh = (c[5] / vmax) * volH;
      ctx.fillRect(xx - Math.floor(bw / 2), h - padB - vh, bw, vh);
      ctx.globalAlpha = 1;
    }
  });
  // average buy / sell lines
  const avgLine = (v, color, label, lx) => {
    if (!v || v <= lo || v >= hi) return;
    const yy = Math.round(y(v)) + 0.5;
    ctx.setLineDash([2, 4]); ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.setLineDash([]);
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(label + ' ' + fm(v), lx, yy - 4);
  };
  avgLine(o.avgBuy, COL.up, 'avg buy', 6);
  avgLine(o.avgSell, COL.down, 'avg sell', 130);
  // your trades: B / S bubbles
  const span = o.iv;
  ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const m of o.markers || []) {
    const i = Math.floor((m.t - data[0][0]) / span);
    if (i < 0 || i >= data.length) continue;
    const xx = xc(i), c = data[i];
    const buy = m.side === 'b';
    const yy = buy ? y(c[3]) + 13 : y(c[2]) - 13;
    ctx.fillStyle = buy ? COL.up : COL.down;
    ctx.beginPath(); ctx.arc(xx, yy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = '#0b0d10'; ctx.fillText(buy ? 'B' : 'S', xx, yy + 0.5);
  }
  ctx.textAlign = 'left';
  ctx.font = '11px ui-monospace, SFMono-Regular, Consolas, monospace';
  // last price
  const last = data[data.length - 1][4];
  const ly = Math.round(y(last)) + 0.5;
  const lc = last >= data[data.length - 1][1] ? COL.up : COL.down;
  ctx.setLineDash([4, 4]); ctx.strokeStyle = lc;
  ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(plotW, ly); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = lc; ctx.fillRect(plotW + 1, ly - 9, padR - 2, 18);
  ctx.fillStyle = '#0b0d10'; ctx.textBaseline = 'middle'; ctx.fillText(fm(last), plotW + 6, ly);
  // crosshair
  const hv = o.hover;
  if (hv && hv.x < plotW && hv.y < h - padB) {
    const i = Math.floor((hv.x - x0) / cw);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(hv.x + 0.5, padT); ctx.lineTo(hv.x + 0.5, h - padB); ctx.moveTo(0, hv.y + 0.5); ctx.lineTo(plotW, hv.y + 0.5); ctx.stroke();
    ctx.setLineDash([]);
    if (hv.y < padT + plotH) {
      const v = lo + (1 - (hv.y - padT) / plotH) * (hi - lo);
      ctx.fillStyle = '#2a2f3a'; ctx.fillRect(plotW + 1, hv.y - 9, padR - 2, 18);
      ctx.fillStyle = '#fff'; ctx.fillText(fm(v), plotW + 6, hv.y);
    }
    const c = data[i];
    if (c) {
      ctx.textBaseline = 'top';
      const chg = c[1] > 0 ? c[4] / c[1] - 1 : 0;
      const txt = `${hhmm(c[0], true)}  O ${fm(c[1])}  H ${fm(c[2])}  L ${fm(c[3])}  C ${fm(c[4])}  ${T.pct(chg)}  Vol ${T.sol(c[5])} SOL`;
      ctx.fillStyle = 'rgba(11,13,16,0.85)'; ctx.fillRect(4, 4, ctx.measureText(txt).width + 12, 18);
      ctx.fillStyle = chg >= 0 ? COL.up : COL.down; ctx.fillText(txt, 10, 8);
    }
  }
};

T.drawLine = (cv, pts, o = {}) => {
  const { ctx, w, h } = fitCanvas(cv);
  ctx.clearRect(0, 0, w, h);
  if (pts.length < 2) {
    ctx.fillStyle = COL.text; ctx.font = '12px system-ui'; ctx.fillText('Collecting history…', 12, h / 2); return;
  }
  const padR = 62, padB = 18, padT = 10, plotW = w - padR, plotH = h - padB - padT;
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  if (o.base !== undefined) { lo = Math.min(lo, o.base); hi = Math.max(hi, o.base); }
  if (hi - lo < 0.01) { hi += 0.5; lo -= 0.5; }
  const pad = (hi - lo) * 0.1; hi += pad; lo -= pad;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const x = t => ((t - t0) / Math.max(1, t1 - t0)) * plotW;
  const y = v => padT + (1 - (v - lo) / (hi - lo)) * plotH;
  ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * i / 4, yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
    ctx.fillStyle = COL.text; ctx.fillText(T.sol(v), plotW + 6, yy);
  }
  const lastV = pts[pts.length - 1][1];
  const color = o.base === undefined ? COL.line : lastV >= o.base ? COL.up : COL.down;
  if (o.base !== undefined) {
    const yy = Math.round(y(o.base)) + 0.5;
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.setLineDash([]);
  }
  const g = ctx.createLinearGradient(0, padT, 0, h - padB);
  g.addColorStop(0, color + '55'); g.addColorStop(1, color + '00');
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(x(p[0]), y(p[1])) : ctx.moveTo(x(p[0]), y(p[1]))));
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
  ctx.lineTo(x(t1), h - padB); ctx.lineTo(0, h - padB); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = COL.text; ctx.textBaseline = 'alphabetic';
  for (let i = 0; i <= 4; i++) { const t = t0 + (t1 - t0) * i / 4; ctx.fillText(T.clock(t).replace(/:\d\d$/, ''), Math.min(plotW - 40, Math.max(40, x(t))), h - 4); }
  ctx.textAlign = 'left';
};

T.spark = (tok, w = 84, hgt = 26) => {
  const arr = tok.c5.slice(-60);
  if (arr.length < 2) return '';
  let lo = Infinity, hi = -Infinity;
  for (const c of arr) { lo = Math.min(lo, c[4]); hi = Math.max(hi, c[4]); }
  if (hi - lo < 1e-9) hi = lo + 1;
  const pts = arr.map((c, i) => `${(i / (arr.length - 1) * w).toFixed(1)},${(hgt - 2 - (c[4] - lo) / (hi - lo) * (hgt - 4)).toFixed(1)}`).join(' ');
  const up = arr[arr.length - 1][4] >= arr[0][4];
  return `<svg class="spark" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><polyline points="${pts}" fill="none" stroke="${up ? COL.up : COL.down}" stroke-width="1.5"/></svg>`;
};
