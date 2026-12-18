import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, evaluate } from '../web/js/model.js';

const data = JSON.parse(readFileSync(new URL('../web/data/cities.json', import.meta.url)));

test('cities.json has 6 global cities and 3 sources', () => {
  assert.equal(data.cities.length, 6);
  assert.equal(data.sources.length, 3);
});

test('every city has 12 valid ERA5 monthly GHI values', () => {
  for (const c of data.cities) {
    assert.equal(c.climate.monthly_ghi_kwh_m2_day.length, 12);
    assert.ok(c.climate.annual_ghi_kwh_m2 > 900 && c.climate.annual_ghi_kwh_m2 < 2600);
  }
});

test('self-consumed kWh never exceeds generated kWh', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    assert.ok(r.annualSelfKwh <= r.annualGenKwh + 1e-6);
    assert.ok(r.selfConsShare >= 0 && r.selfConsShare <= 1);
  }
});

test('angled 35° railing outperforms 90° vertical flush mount in annual yield', () => {
  const mum = data.cities.find((c) => c.id === 'mumbai');
  const r90 = evaluate(mum, { ...defaults(), tilt_deg: 90 });
  const r35 = evaluate(mum, { ...defaults(), tilt_deg: 35 });
  assert.ok(r35.annualGenKwh > r90.annualGenKwh);
});

test('heavier opposite-building canyon shade reduces annual generation', () => {
  const ber = data.cities.find((c) => c.id === 'berlin');
  const rClear = evaluate(ber, { ...defaults(), shade_deg: 0 });
  const rShade = evaluate(ber, { ...defaults(), shade_deg: 40 });
  assert.ok(rClear.annualGenKwh > rShade.annualGenKwh);
});

test('adding a plug-in battery increases self-consumption share when baseload is low', () => {
  const ber = data.cities.find((c) => c.id === 'berlin');
  const r0 = evaluate(ber, { ...defaults(), baseload_w: 80, battery_kwh: 0 });
  const rB = evaluate(ber, { ...defaults(), baseload_w: 80, battery_kwh: 1.6 });
  assert.ok(rB.annualSelfKwh >= r0.annualSelfKwh);
  assert.ok(rB.totalCapexUsd > r0.totalCapexUsd);
});

test('Berlin & Mumbai pay back faster than low-tariff hydro-rich Toronto', () => {
  const ber = evaluate(data.cities.find((c) => c.id === 'berlin'), defaults());
  const mum = evaluate(data.cities.find((c) => c.id === 'mumbai'), defaults());
  const tor = evaluate(data.cities.find((c) => c.id === 'toronto'), defaults());
  assert.ok(ber.simplePaybackYr < tor.simplePaybackYr);
  assert.ok(mum.simplePaybackYr < tor.simplePaybackYr);
});

test('Mumbai avoids > 5× more grid CO2/yr than nuclear/hydro Toronto per kWh', () => {
  const mum = evaluate(data.cities.find((c) => c.id === 'mumbai'), defaults());
  const tor = evaluate(data.cities.find((c) => c.id === 'toronto'), defaults());
  assert.ok(mum.co2SavedKgYr > tor.co2SavedKgYr * 5);
});

test('doubling utility tariff halves simple payback years', () => {
  const ber = data.cities[0];
  const r1 = evaluate(ber, { ...defaults(), tariff_mult: 1.0 });
  const r2 = evaluate(ber, { ...defaults(), tariff_mult: 2.0 });
  assert.ok(Math.abs(r1.simplePaybackYr - 2 * r2.simplePaybackYr) < 1e-6);
});

test('inverter clipping lowers output if panel_wp exceeds inverter_w', () => {
  const ber = data.cities[0];
  const rMatch = evaluate(ber, { ...defaults(), panel_wp: 800, inverter_w: 800 });
  const rClip = evaluate(ber, { ...defaults(), panel_wp: 800, inverter_w: 400 });
  assert.ok(rMatch.annualGenKwh > rClip.annualGenKwh);
});

test('higher discount rate lowers NPV', () => {
  const ber = data.cities[0];
  const rLow = evaluate(ber, { ...defaults(), discount_rate: 0.03 });
  const rHigh = evaluate(ber, { ...defaults(), discount_rate: 0.11 });
  assert.ok(rLow.npvUsd > rHigh.npvUsd);
});

test('every city produces 12 finite monthly outputs', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    assert.equal(r.months.length, 12);
    assert.ok(Number.isFinite(r.simplePaybackYr) && r.simplePaybackYr > 0);
  }
});
