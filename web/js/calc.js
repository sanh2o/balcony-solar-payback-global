import { chrome, loadData, fmt, COL, clear, monthBars, verdictBadge, defaults, evaluate } from './common.js';
import { PARAMS } from './model.js';

chrome('calc');
const data = await loadData();
const $ = (id) => document.getElementById(id);

const q = new URLSearchParams(location.search);
const state = { c: data.byId[q.get('c')] ? q.get('c') : 'berlin', p: defaults() };
for (const k of Object.keys(PARAMS)) if (q.has(k) && isFinite(+q.get(k))) state.p[k] = +q.get(k);

function buildControls() {
  $('c').innerHTML = data.cities.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  const host = $('params');
  host.innerHTML = '';
  for (const [k, [def, lo, hi, step, unit, , label, kind, note]] of Object.entries(PARAMS)) {
    const d = document.createElement('div');
    d.className = 'ctl';
    d.innerHTML = `<label for="p-${k}">${label} <span class="v" id="pv-${k}"></span></label>`
      + `<input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${step}">`
      + `<div class="src"><span class="kind ${kind}">${kind}</span> ${note}</div>`;
    host.appendChild(d);
    $('p-' + k).oninput = () => { state.p[k] = +$('p-' + k).value; render(); };
  }
  $('c').onchange = () => { state.c = $('c').value; render(); };
  $('reset').onclick = () => { state.p = defaults(); render(); };
}

function syncUI() {
  $('c').value = state.c;
  for (const [k, [, , , , unit]] of Object.entries(PARAMS)) {
    $('p-' + k).value = state.p[k];
    const v = state.p[k];
    const disp = unit === 'share' ? fmt.pct(v, 0) : `${fmt.n(v, k === 'temp_coeff' ? 4 : v % 1 ? 2 : 0)} ${unit}`;
    $('pv-' + k).textContent = disp;
  }
  const base = defaults();
  const u = new URLSearchParams({ c: state.c });
  for (const [k, v] of Object.entries(state.p)) if (v !== base[k]) u.set(k, v);
  history.replaceState(null, '', '?' + u.toString());
}

function render() {
  syncUI();
  const city = data.byId[state.c];
  const r = evaluate(city, state.p);
  const [cls, word] = verdictBadge(r.verdict);
  $('title').textContent = city.name;
  $('lede').textContent = city.source;

  const kpis = [
    [`${fmt.n(r.simplePaybackYr, 1)} yr`, 'simple payback', cls],
    [fmt.usd(r.annualSavingsUsd, 0) + '/yr', `${city.currency}${fmt.n(r.annualSavingsLocal, 0)} local saved`, ''],
    [`${fmt.n(r.annualSelfKwh, 0)} kWh`, `self-used (${fmt.pct(r.selfConsShare)} of ${fmt.n(r.annualGenKwh, 0)} kWh)`, ''],
    [fmt.usd(r.totalCapexUsd, 0), `${city.currency}${fmt.n(r.totalCapexLocal, 0)} kit + battery`, ''],
    [fmt.usd(r.npvUsd, 0), `${state.p.life_yr}-yr NPV at ${fmt.pct(state.p.discount_rate)}`, r.npvUsd >= 0 ? 'good' : 'bad'],
    [`$${fmt.n(r.lcoeUsdKwh, 3)}/kWh`, 'effective self-used LCOE', ''],
    [`${fmt.n(r.co2SavedKgYr, 0)} kg/yr`, `grid CO₂ avoided (${city.grid_co2_g_kwh} g/kWh)`, ''],
  ];
  $('kpis').innerHTML = kpis.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('')
    + `<div class="kpi"><b><span class="chip ${cls}">${word}</span></b><span>${state.p.tilt_deg}° tilt · ${state.p.shade_deg}° shade</span></div>`;

  monthBars(clear($('month-chart')), r.months, { W: 540, H: 220 });

  // Sensitivity across tilt (90 vs 35) and battery (0 vs 1.5 kWh)
  const tilt35 = evaluate(city, { ...state.p, tilt_deg: 35 });
  const batt = evaluate(city, { ...state.p, battery_kwh: 1.6 });
  $('compare-rows').innerHTML = [
    ['Current scenario', `${state.p.tilt_deg}°`, `${state.p.battery_kwh} kWh`, fmt.n(r.annualSelfKwh, 0), fmt.usd(r.totalCapexUsd, 0), `${fmt.n(r.simplePaybackYr, 1)} yr`],
    ['Angled 35° bracket', '35°', `${state.p.battery_kwh} kWh`, fmt.n(tilt35.annualSelfKwh, 0), fmt.usd(tilt35.totalCapexUsd, 0), `${fmt.n(tilt35.simplePaybackYr, 1)} yr`],
    ['+1.6 kWh plug-in LFP', `${state.p.tilt_deg}°`, '1.6 kWh', fmt.n(batt.annualSelfKwh, 0), fmt.usd(batt.totalCapexUsd, 0), `${fmt.n(batt.simplePaybackYr, 1)} yr`],
  ].map((row) => `<tr>${row.map((c, i) => `<td class="${i >= 3 ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('');
}

buildControls();
render();
