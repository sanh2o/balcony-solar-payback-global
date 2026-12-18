# Balcony Solar Payback · Global

**What does an 800 W balcony solar railing kit actually earn across six global cities?**

An open calculation study combining 5 years of ERA5 solar/temperature climatology (`Berlin`, `Mumbai`, `Pune`, `Tokyo`, `Toronto`, `New York`) with railing tilt, azimuth, urban-canyon shading, inverter clipping, daytime apartment self-consumption, and optional plug-in battery storage.

Site: https://sanh2o.github.io/balcony-solar-payback-global/

## Run & verify locally

```bash
node --test tests/*.test.mjs
node scripts/results.mjs
python3 scripts/qa_domain.py
python3 -m http.server -d web 8000
```

## Licence

Code: MIT. Text, figures, and derived data: CC BY 4.0. ERA5 data © Copernicus Climate Change Service via Open-Meteo (CC BY 4.0). See [`LICENSE`](LICENSE).
