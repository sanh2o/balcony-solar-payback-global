import { chrome, loadData, fmt, COL, hBars, monthBars, verdictBadge, defaults, evaluate } from './common.js';

chrome('index');
const data = await loadData();
const P0 = defaults();

const rows = data.cities.map((c) => ({ c, r: evaluate(c, P0) }));

hBars(document.getElementById('payback-chart'), rows.map(({ c, r }) => [
  c.short,
  r.simplePaybackYr,
  r.verdict === 'fast-payback' ? COL.sage : r.verdict === 'viable' ? COL.ochre : COL.terra,
  `<b>${c.name}</b><br>Payback: ${fmt.n(r.simplePaybackYr, 1)} yr · Self-used: ${fmt.n(r.annualSelfKwh, 0)} kWh/yr`,
]), { W: 540, left: 110, unit: (v) => `${fmt.n(v, 1)} yr` });

hBars(document.getElementById('co2-chart'), rows.map(({ c, r }) => [
  c.short,
  r.co2SavedKgYr,
  COL.teal,
  `<b>${c.name}</b><br>Grid factor: ${c.grid_co2_g_kwh} g CO2/kWh`,
]), { W: 540, left: 110, unit: (v) => `${fmt.n(v, 0)} kg/yr` });

const host = document.getElementById('cards');
for (const { c, r } of rows) {
  const [cls, word] = verdictBadge(r.verdict);
  const el = document.createElement('article');
  el.className = 'card cor';
  el.innerHTML = `
    <div>
      <span class="chip ${cls}">${word}</span>
      <h3 style="margin-top:8px">${c.name}</h3>
      <div class="where">Tariff ${c.currency}${c.tariff_local}/kWh · Kit ${c.currency}${fmt.n(c.kit_cost_local)}</div>
    </div>
    <div class="mini"></div>
    <div class="stats">
      <div class="stat"><b>${fmt.n(r.annualGenKwh, 0)}</b><span>kWh generated/yr</span></div>
      <div class="stat"><b>${fmt.pct(r.selfConsShare)}</b><span>self-consumed</span></div>
      <div class="stat"><b>${fmt.n(r.simplePaybackYr, 1)} yr</b><span>payback (90° rail)</span></div>
    </div>
    <div><a class="btn ghost" href="calculator.html?c=${c.id}">Configure balcony in calculator →</a></div>
  `;
  monthBars(el.querySelector('.mini'), r.months);
  host.appendChild(el);
}

document.getElementById('findings').innerHTML = [
  ['1. Tariff & vertical sun beat raw GHI', 'Berlin has 38% less sunlight than Mumbai, yet pays back rapidly because high residential tariffs (€0.36/kWh) and low 800 W kit prices turn self-consumed watts into cash fast.'],
  ['2. Tilted brackets help most in low latitudes', 'At 19° N (Mumbai/Pune), flush 90° railings lose heavily to high overhead sun—a 30°–40° angled mount boosts yield substantially while shading windows below.'],
  ['3. Plug-in batteries rarely speed up payback', 'Unless daytime apartment base load is tiny (< 70 W), adding $420/kWh of plug-in storage doubles CapEx faster than it adds avoided-tariff kWh.'],
].map(([t, b]) => `<div class="card"><h3>${t}</h3><p class="small" style="color:var(--ink2)">${b}</p></div>`).join('');
