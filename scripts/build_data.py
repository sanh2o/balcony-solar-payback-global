#!/usr/bin/env python3
"""Build web/data/cities.json for Balcony Solar Payback · Global.

Fetches real 2020–2024 monthly GHI, DHI, and air temperature from Open-Meteo ERA5 archive
(cached in raw/solar_climate.json) for 6 global apartment markets.
"""
from __future__ import annotations

import json
import time
import urllib.request
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "solar_climate.json"
OUT = ROOT / "web" / "data" / "cities.json"

CITIES = [
    {
        "id": "berlin",
        "name": "Berlin, Germany",
        "short": "Berlin",
        "lat": 52.5200,
        "lon": 13.4050,
        "currency": "€",
        "fx_to_usd": 1.08,
        "tariff_local": 0.36,
        "kit_cost_local": 520,
        "grid_co2_g_kwh": 380,
        "feed_in_allowed": False,
        "source": "BNetzA / Destatis residential €0.36/kWh; typical 800 W Balkonkraftwerk €450–600",
    },
    {
        "id": "mumbai",
        "name": "Mumbai, India",
        "short": "Mumbai",
        "lat": 19.0760,
        "lon": 72.8777,
        "currency": "₹",
        "fx_to_usd": 0.0119,
        "tariff_local": 9.8,
        "kit_cost_local": 32000,
        "grid_co2_g_kwh": 710,
        "feed_in_allowed": False,
        "source": "MERC/BEST-Tata 301–500 kWh slab ~₹9.8/kWh; CEA CO2 baseline 0.71 t/MWh",
    },
    {
        "id": "pune",
        "name": "Pune, India",
        "short": "Pune",
        "lat": 18.5204,
        "lon": 73.8567,
        "currency": "₹",
        "fx_to_usd": 0.0119,
        "tariff_local": 10.5,
        "kit_cost_local": 32000,
        "grid_co2_g_kwh": 710,
        "feed_in_allowed": False,
        "source": "MSEDCL 301–500 kWh residential slab ~₹10.5/kWh; CEA grid factor",
    },
    {
        "id": "tokyo",
        "name": "Tokyo, Japan",
        "short": "Tokyo",
        "lat": 35.6762,
        "lon": 139.6503,
        "currency": "¥",
        "fx_to_usd": 0.0066,
        "tariff_local": 36.0,
        "kit_cost_local": 95000,
        "grid_co2_g_kwh": 450,
        "feed_in_allowed": False,
        "source": "TEPCO Tier-2/3 residential ~¥36/kWh; METI grid emission factor",
    },
    {
        "id": "toronto",
        "name": "Toronto, Canada",
        "short": "Toronto",
        "lat": 43.6532,
        "lon": -79.3832,
        "currency": "CA$",
        "fx_to_usd": 0.72,
        "tariff_local": 0.165,
        "kit_cost_local": 850,
        "grid_co2_g_kwh": 40,
        "feed_in_allowed": False,
        "source": "Ontario Energy Board mid/on-peak avg ~CA$0.165/kWh all-in; hydro/nuclear low-carbon grid",
    },
    {
        "id": "nyc",
        "name": "New York City, USA",
        "short": "New York",
        "lat": 40.7128,
        "lon": -74.0060,
        "currency": "$",
        "fx_to_usd": 1.00,
        "tariff_local": 0.27,
        "kit_cost_local": 720,
        "grid_co2_g_kwh": 290,
        "feed_in_allowed": False,
        "source": "ConEd residential supply+delivery ~$0.27/kWh; NYISO Zone J grid mix",
    },
]


def fetch_solar(lat: float, lon: float) -> dict:
    url = (
        f"https://archive-api.open-meteo.com/v1/archive?latitude={lat:.4f}&longitude={lon:.4f}"
        f"&start_date=2020-01-01&end_date=2024-12-31"
        f"&hourly=shortwave_radiation,diffuse_radiation,temperature_2m&timezone=UTC"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "gridatlas-balcony-solar/1.0"})
    with urllib.request.urlopen(req, timeout=45) as r:
        j = json.loads(r.read().decode("utf-8"))

    times = j["hourly"]["time"]
    ghi = np.array([x if x is not None else 0.0 for x in j["hourly"]["shortwave_radiation"]], dtype=float)
    dhi = np.array([x if x is not None else 0.0 for x in j["hourly"]["diffuse_radiation"]], dtype=float)
    temp = np.array([x if x is not None else 20.0 for x in j["hourly"]["temperature_2m"]], dtype=float)
    months = np.array([int(t[5:7]) for t in times], dtype=int)

    # Compute mean monthly daily GHI (kWh/m2/day), diffuse fraction, and daytime avg temp
    m_ghi, m_diff_frac, m_temp = [], [], []
    for m in range(1, 13):
        mask = months == m
        g_m = ghi[mask]
        d_m = dhi[mask]
        t_m = temp[mask]
        daily_ghi = float(np.mean(g_m) * 24.0 / 1000.0)
        tot_g = float(np.sum(g_m))
        df = float(np.sum(d_m) / tot_g) if tot_g > 0 else 0.45
        day_t = float(np.mean(t_m[g_m > 50])) if np.any(g_m > 50) else float(np.mean(t_m))
        m_ghi.append(round(daily_ghi, 2))
        m_diff_frac.append(round(min(0.95, max(0.15, df)), 3))
        m_temp.append(round(day_t, 1))

    return {
        "years": "2020-2024",
        "monthly_ghi_kwh_m2_day": m_ghi,
        "monthly_diffuse_frac": m_diff_frac,
        "monthly_day_temp_c": m_temp,
        "annual_ghi_kwh_m2": round(sum(d * md for d, md in zip(m_ghi, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])), 0),
    }


def main() -> None:
    cache = json.loads(RAW.read_text(encoding="utf-8")) if RAW.is_file() else {}
    out_cities = []
    for c in CITIES:
        cid = c["id"]
        if cid in cache:
            clim = cache[cid]
        else:
            clim = fetch_solar(c["lat"], c["lon"])
            cache[cid] = clim
            time.sleep(0.4)
        out_cities.append({**c, "climate": clim})

    RAW.write_text(json.dumps(cache, indent=2) + "\n", encoding="utf-8")
    payload = {
        "title": "Balcony Solar Payback · Global",
        "cities": out_cities,
        "sources": [
            {"id": "era5_solar", "label": "ERA5 Reanalysis 2020–2024 via Open-Meteo (CC BY 4.0)", "detail": "Hourly global horizontal irradiance (GHI), diffuse radiation (DHI), and 2 m daytime air temperature across 5 full years."},
            {"id": "poa_model", "label": "Liu–Jordan / Perez Isotropic Sky Transposition", "detail": "Direct beam projection onto tilted/rotated railing plane + isotropic diffuse + ground/balcony albedo (0.20) minus urban-canyon horizon cut-off."},
            {"id": "tariffs", "label": "2025–2026 Public Residential Utility Tariffs", "detail": "BNetzA (Berlin), MERC/MSEDCL 301–500 kWh slab (Mumbai/Pune), TEPCO (Tokyo), OEB (Toronto), ConEd (NYC)."},
        ],
    }
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    for c in out_cities:
        print(f"{c['id']:8s} annual_ghi={c['climate']['annual_ghi_kwh_m2']:5.0f} kWh/m2/yr tariff={c['currency']}{c['tariff_local']}")


if __name__ == "__main__":
    main()
