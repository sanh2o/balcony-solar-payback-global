import { renderChrome, fmt, COL, svg, text, scale, hBars, clear, hover } from './kit.js';
import { defaults, evaluate } from './model.js';

export const REPO = 'https://github.com/sanh2o/balcony-solar-payback-global';

export async function loadData() {
  const r = await fetch('data/cities.json');
  const d = await r.json();
  d.byId = Object.fromEntries(d.cities.map((c) => [c.id, c]));
  return d;
}

export function chrome(active) {
  renderChrome({
    brandMain: 'Balcony Solar',
    brandSub: '· Global Payback',
    repo: REPO,
    tabs: [
      ['index', 'index.html', 'Cities'],
      ['calc', 'calculator.html', 'Calculator'],
      ['methods', 'methods.html', 'Methods &amp; sources'],
    ],
    active,
    footerHtml: `Independent urban-energy study under <a href="https://sanh2o.github.io/">sanh2o / GridAtlas</a>.
      Solar irradiance and daytime temperatures from ERA5 2020–2024 (Open-Meteo, CC BY 4.0).
      Computed in your browser from <a href="${REPO}/blob/main/web/js/model.js">one model file</a>. Code MIT, text and data CC BY 4.0.`,
  });
}

export function monthBars(host, months, { W = 420, H = 145 } = {}) {
  const L = 34, R = 8, T = 12, B = 22;
  const mx = Math.max(10, ...months.map((m) => m.genKwh)) * 1.1;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' });
  const bw = (W - L - R) / 12;
  const yS = scale(0, mx, H - B, T);
  const lbls = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  months.forEach((m, i) => {
    const x = L + i * bw + 2;
    const w = Math.max(4, bw - 4);
    const b1 = svg('rect', { x, y: yS(m.genKwh), width: w, height: H - B - yS(m.genKwh), rx: 2, fill: COL.ochreS, stroke: COL.ochre, 'stroke-width': 1 }, s);
    const b2 = svg('rect', { x, y: yS(m.selfKwh), width: w, height: H - B - yS(m.selfKwh), rx: 2, fill: COL.teal }, s);
    hover(b2, `Month ${m.month}: ${m.selfKwh} kWh used / ${m.genKwh} kWh generated`);
    hover(b1, `Month ${m.month}: ${m.selfKwh} kWh used / ${m.genKwh} kWh generated`);
    text(s, x + w / 2, H - 6, lbls[i], { 'text-anchor': 'middle', class: 'lbl' });
  });
  text(s, L - 4, T + 4, `${Math.round(mx)}`, { 'text-anchor': 'end', class: 'lbl' });
  host.appendChild(s);
  return s;
}

export function verdictBadge(v) {
  if (v === 'fast-payback') return ['good', 'fast payback (<=5y)'];
  if (v === 'viable') return ['warn', 'viable (5–10y)'];
  return ['bad', 'slow (>10y)'];
}

export { fmt, COL, svg, text, scale, hBars, clear, hover, defaults, evaluate };
