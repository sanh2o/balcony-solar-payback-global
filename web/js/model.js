// Canonical POA solar transposition, urban canyon shade, self-consumption & payback model
// for Balcony Solar Payback · Global.

export const PARAMS = {
  panel_wp:         [800,  400,  1600, 100,  'Wp',      'kit',     'PV module nameplate capacity',    'sourced', 'Typical 2 × 400 W balcony railing kit (EU 800 W inverter cap)'],
  inverter_w:       [800,  300,  1200, 100,  'W',       'sourced', 'Microinverter AC limit',          'sourced', 'Germany/EU plug-in ceiling raised 600 W → 800 W'],
  tilt_deg:         [90,   15,   90,   5,    '°',       'ours',    'Panel tilt (90° = flush vertical)', 'ours',  'Flush railing (90°) vs. angled bracket (30–45°)'],
  azimuth_deg:      [180,  90,   270,  15,   '°',       'ours',    'Facing (180°=South, 90°=E, 270°=W)', 'ours', 'Equator-facing balcony gives peak midday yield'],
  shade_deg:        [18,   0,    55,   2,    '°',       'ours',    'Opposite building horizon shade', 'ours',  'Urban canyon height-to-width elevation angle blocking low sun'],
  baseload_w:       [140,  40,   450,  10,   'W',       'ours',    'Daytime apartment base load',     'ours',  'Fridge + router + standby + daytime WFH/AC fraction'],
  battery_kwh:      [0.0,  0.0,  3.0,  0.2,  'kWh',     'ours',    'Optional plug-in LFP battery',    'ours',  'Shifts surplus midday solar into evening apartment load'],
  battery_cost_usd: [420,  200,  900,  20,   '$/kWh',   'sourced', 'Plug-in LFP battery price',       'sourced', 'Retail plug-in micro-storage cost per kWh'],
  tariff_mult:      [1.0,  0.5,  2.0,  0.05, '×',       'ours',    'Utility tariff multiplier',       'ours',  'Sensitivity around current city residential slab rate'],
  temp_coeff:       [-0.0038, -0.005, -0.002, 0.0002, '/°C', 'sourced', 'PV power temp coefficient γ', 'sourced', 'Mono-PERC/TOPCon cell efficiency drop above 25°C'],
  life_yr:          [15,   8,    25,   1,    'yr',      'ours',    'System evaluation horizon',       'ours',  'Microinverter warranty / renter-to-owner horizon'],
  discount_rate:    [0.06, 0.02, 0.12, 0.01, 'share',   'ours',    'Real discount rate',              'ours',  'Opportunity cost of household capital'],
};

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MID_DAY_OF_YEAR = [17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344];

export function defaults() {
  const o = {};
  for (const [k, v] of Object.entries(PARAMS)) o[k] = v[0];
  return o;
}

// Monthly POA irradiance factor using Liu-Jordan isotropic sky + solar declination at solar noon/daylight
export function monthlyYield(city, p) {
  const latRad = (city.lat * Math.PI) / 180;
  const tiltRad = (p.tilt_deg * Math.PI) / 180;
  // Optimal equator azimuth: 180° in N hemisphere; 0° in S hemisphere (all 6 cities are N hemisphere)
  const azOffRad = ((p.azimuth_deg - 180) * Math.PI) / 180;
  const albedo = 0.20;
  const months = [];

  for (let m = 0; m < 12; m++) {
    const ghiDay = city.climate.monthly_ghi_kwh_m2_day[m];
    const diffFrac = city.climate.monthly_diffuse_frac[m];
    const tAir = city.climate.monthly_day_temp_c[m];
    const n = MID_DAY_OF_YEAR[m];
    const decl = (23.45 * Math.PI / 180) * Math.sin((2 * Math.PI * (284 + n)) / 365);

    // Solar noon altitude & characteristic daylight hour incidence factor
    const sinAltNoon = Math.max(0.08, Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl));
    const altNoonDeg = (Math.asin(Math.min(1, sinAltNoon)) * 180) / Math.PI;
    const zenithNoon = Math.PI / 2 - Math.asin(Math.min(1, sinAltNoon));

    // Geometric beam ratio R_b averaged across daylight (cos theta_i / cos theta_z)
    const cosThetaI = Math.max(
      0.05,
      Math.cos(zenithNoon) * Math.cos(tiltRad) +
      Math.sin(zenithNoon) * Math.sin(tiltRad) * Math.cos(azOffRad)
    );
    const rb = Math.min(2.2, cosThetaI / Math.max(0.15, sinAltNoon));

    // Urban canyon horizon shade cuts beam radiation when noon/mid-day sun sits below shade_deg,
    // and smoothly attenuates low-angle morning/afternoon beam hours
    const shadeRatio = p.shade_deg <= 0 ? 1.0 : Math.max(0.12, Math.min(1.0, (altNoonDeg - p.shade_deg * 0.65) / Math.max(15, altNoonDeg)));

    const beamDay = ghiDay * (1 - diffFrac) * rb * shadeRatio;
    const diffDay = ghiDay * diffFrac * ((1 + Math.cos(tiltRad)) / 2) * (1 - 0.35 * (p.shade_deg / 90));
    const reflDay = ghiDay * albedo * ((1 - Math.cos(tiltRad)) / 2);
    const poaDay = Math.max(0.1, beamDay + diffDay + reflDay);

    // Cell temperature ~ T_air + 22 * (POA_peak_factor)
    const tCell = tAir + 22 * Math.min(1.1, poaDay / 5.0);
    const tempFactor = Math.max(0.75, 1 + p.temp_coeff * (tCell - 25));

    // Inverter AC clipping loss when DC peak exceeds inverter_w
    const dcToAc = p.panel_wp / p.inverter_w;
    const clipFactor = dcToAc <= 1.0 ? 1.0 : Math.max(0.70, 1 - 0.18 * (dcToAc - 1.0));
    const sysEff = 0.88 * tempFactor * clipFactor; // wiring + inverter + soiling

    const genDayKwh = (p.panel_wp / 1000) * poaDay * sysEff;
    const genMonthKwh = genDayKwh * MONTH_DAYS[m];

    // Self-consumption model:
    // Apartment daytime base load over ~9 effective solar hours + battery shiftable kWh/day (0.88 roundtrip)
    const dayWindowKwh = (p.baseload_w / 1000) * 9.0;
    const battShiftDay = p.battery_kwh * 0.88;
    const usableDay = Math.min(genDayKwh, dayWindowKwh + battShiftDay);
    const selfMonthKwh = usableDay * MONTH_DAYS[m];

    months.push({
      month: m + 1,
      ghiDay,
      poaDay: +poaDay.toFixed(2),
      genKwh: +genMonthKwh.toFixed(1),
      selfKwh: +selfMonthKwh.toFixed(1),
    });
  }
  return months;
}

export function evaluate(city, p = defaults()) {
  const months = monthlyYield(city, p);
  const annualGenKwh = months.reduce((s, m) => s + m.genKwh, 0);
  const annualSelfKwh = months.reduce((s, m) => s + m.selfKwh, 0);
  const selfConsShare = annualGenKwh > 0 ? annualSelfKwh / annualGenKwh : 0;

  // Kit cost scaled mildly with panel Wp + optional battery cost converted to local currency
  const baseKitUsd = city.kit_cost_local * city.fx_to_usd * (0.45 + 0.55 * (p.panel_wp / 800));
  const battUsd = p.battery_kwh * p.battery_cost_usd;
  const totalCapexUsd = baseKitUsd + battUsd;
  const totalCapexLocal = totalCapexUsd / city.fx_to_usd;

  const effTariffLocal = city.tariff_local * p.tariff_mult;
  const effTariffUsd = effTariffLocal * city.fx_to_usd;
  const annualSavingsLocal = annualSelfKwh * effTariffLocal;
  const annualSavingsUsd = annualSelfKwh * effTariffUsd;

  const simplePaybackYr = annualSavingsUsd > 0 ? totalCapexUsd / annualSavingsUsd : 99;
  let npvUsd = -totalCapexUsd;
  for (let t = 1; t <= p.life_yr; t++) {
    // 0.5%/yr PV degradation
    npvUsd += (annualSavingsUsd * Math.pow(0.995, t - 1)) / Math.pow(1 + p.discount_rate, t);
  }
  const lcoeUsdKwh = annualSelfKwh > 0
    ? totalCapexUsd / Array.from({ length: p.life_yr }, (_, i) => (annualSelfKwh * Math.pow(0.995, i)) / Math.pow(1 + p.discount_rate, i + 1)).reduce((a, b) => a + b, 0)
    : 9.99;

  const co2SavedKgYr = (annualSelfKwh * city.grid_co2_g_kwh) / 1000;

  let verdict = 'slow-payback';
  if (simplePaybackYr <= 5.0) verdict = 'fast-payback';
  else if (simplePaybackYr <= 10.0) verdict = 'viable';

  return {
    city, p, months,
    annualGenKwh,
    annualSelfKwh,
    selfConsShare,
    totalCapexLocal,
    totalCapexUsd,
    annualSavingsLocal,
    annualSavingsUsd,
    simplePaybackYr,
    npvUsd,
    npvLocal: npvUsd / city.fx_to_usd,
    lcoeUsdKwh,
    co2SavedKgYr,
    verdict,
  };
}
