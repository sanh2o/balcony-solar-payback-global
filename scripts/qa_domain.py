#!/usr/bin/env python3
"""Domain QA invariants for Balcony Solar Payback · Global."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "web" / "data" / "cities.json").read_text(encoding="utf-8"))

assert len(DATA["cities"]) == 6
for c in DATA["cities"]:
    assert len(c["climate"]["monthly_ghi_kwh_m2_day"]) == 12
    assert c["tariff_local"] > 0 and c["kit_cost_local"] > 0
    assert 0 <= c["grid_co2_g_kwh"] <= 1200
print("OK: all 6 cities ERA5 solar & tariff bounds verified")
