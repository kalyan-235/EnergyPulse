# EnergyPulse — Smart Meter Household Electricity Load Forecaster

**Complete Project Documentation & Model Evaluation Report**

- **Project Path:** `D:\TSS\DS-10\EnergyPulse`
- **Date:** December 30, 2026
- **Stack:** Python 3.14 (`.venv`), Prophet 1.6.0, LightGBM 4.7.0, FastAPI 0.170.4, React + Vite, React Router, Recharts
- **Households Evaluated:** `H001`, `H002`, `H003` (2,160 hourly records each · 6,480 total rows)

---

## 1. Executive Summary

EnergyPulse is an end-to-end Data Science and Full-Stack application that forecasts hourly household electricity consumption from smart-meter interval data. It combines statistical seasonality modeling (**Prophet**), gradient-boosted lag/rolling forecasting (**LightGBM**), and validation-selected **Hybrid Blending**, exposed through a **FastAPI** REST backend and an interactive five-page **React + Vite** dashboard.

> [!NOTE]
> The included dataset (`dataset/raw/demo_smart_meter.csv`) is synthetic smart-meter data generated for software testing and demonstration (30-minute intervals aggregated to hourly kWh). Replace it with a licensed real-world dataset (such as Low Carbon London or UCI Household Power Consumption) for formal academic evaluation.

### Key Outcomes
- **Automated multi-household training:** `python -m ml.train --all` discovers and trains separate Prophet, LightGBM, and Hybrid artifacts per household under `ml/saved_models/`.
- **Best test MAE across all three households:**
  - **H001:** `0.0264 kWh` (47.0% lower MAE than the previous-week baseline `0.0498 kWh`)
  - **H002:** `0.0243 kWh` (56.0% lower MAE than the previous-week baseline `0.0553 kWh`)
  - **H003:** `0.0237 kWh` (40.3% lower MAE than the previous-week baseline `0.0397 kWh`)
- **Full-stack verification:** 10/10 `pytest` checks passed, all REST API endpoints verified live with distinct per-household predictions, and Vite production build succeeded in `785ms` with zero errors.

---

## 2. System Architecture

![EnergyPulse End-to-End System Architecture](./images/00_system_architecture.png)

### Folder Structure
```text
EnergyPulse/
├── dataset/
│   ├── raw/                     # demo_smart_meter.csv & README.txt
│   └── processed/               # hourly_energy.csv (6,480 hourly rows)
├── notebooks/                   # 01–05 exploratory & modeling notebooks
├── ml/
│   ├── preprocessing.py         # CSV validation & hourly kWh aggregation
│   ├── features.py              # Leakage-aware calendar, lag & rolling features
│   ├── prophet_model.py         # Prophet wrapper with aligned future dates
│   ├── lightgbm_model.py        # LightGBM training & recursive forecasting
│   ├── hybrid_model.py          # Validation-MAE blend selection & prediction
│   ├── metrics.py               # MAE, RMSE, sMAPE calculators
│   ├── train.py                 # Single (--household) & batch (--all) training
│   ├── evaluate.py              # Print saved evaluation metrics
│   ├── predict.py               # Artifact loader & aligned hybrid forecast
│   └── saved_models/            # H001/H002/H003 joblib + json artifacts
├── backend/app/
│   ├── main.py                  # FastAPI entry point & CORS config
│   ├── routes/api.py            # REST endpoints & validation
│   ├── schemas/requests.py      # Pydantic request models
│   └── services/data_service.py # Household loading, summaries & history
├── frontend/src/
│   ├── App.jsx & main.jsx       # BrowserRouter & shared household state
│   ├── layouts/Sidebar.jsx      # Responsive navigation for all 5 routes
│   ├── services/api.js          # Typed fetch helpers & error parsing
│   ├── charts/                  # ForecastChart, HistoryChart, MetricsComparisonChart
│   ├── components/MetricCard.jsx
│   └── pages/                   # Overview, Forecasting, Households, Models, Demand Response
├── reports/                     # Report documents & output images
├── tests/                       # pytest unit & API integration tests
├── requirements.txt
└── README.md
```

---

## 3. Dataset Analysis & Historical Consumption

The processed dataset (`dataset/processed/hourly_energy.csv`) aggregates 30-minute interval readings (`energy_kwh`) into clock-hour sums (`y`) across **January 1, 2024 00:00** to **March 30, 2024 23:00** (90 contiguous days, **0 missing values**).

| Household | Hourly Records | Total Usage (kWh) | Avg Hourly (kWh/h) | Min (kWh) | Peak (kWh) | Peak Timestamp | Model Trained |
| --- | ---: | ---: | ---: | ---: | ---: | --- | :---: |
| **H001** | 2,160 | 829.0407 | 0.3838 | 0.1285 | 0.8368 | 2024-03-09 20:00 | Yes |
| **H002** | 2,160 | 1,037.6790 | 0.4804 | 0.1893 | 1.0554 | 2024-01-06 19:00 | Yes |
| **H003** | 2,160 | 661.7599 | 0.3064 | 0.0924 | 0.6723 | 2024-03-09 19:00 | Yes |

![Historical Household Electricity Consumption](./images/01_historical_load_all_households.png)

![Household Consumption Summary](./images/05_household_summary_stats.png)

All three households exhibit clear dual-peak diurnal patterns: a moderate **morning peak (~07:00)** and a dominant **evening peak (~19:00–20:00)**. **H002** has the highest overall consumption (~25% above `H001` and ~57% above `H003`).

---

## 4. Machine Learning Pipeline

### Data Splitting (Leakage-Free Chronological Split)
Each household series (2,160 hours) is split strictly in chronological order without shuffling:
- **Train (65%):** 1,404 hours — fits candidate Prophet and LightGBM models.
- **Validation (15%):** 324 hours — evaluates candidates and selects the hybrid blend weight `w` in `[0.0, 0.1, ..., 1.0]` minimizing MAE.
- **Refit (80%):** 1,728 hours (train + validation, through `2024-03-12 23:00:00`) — final models saved to `ml/saved_models/`.
- **Test (20%):** 432 hours — held-out chronological evaluation window.

### Feature Engineering (`ml/features.py`)
- **Calendar features:** `hour`, `dayofweek`, `day`, `month`, `is_weekend`.
- **Lag features:** `lag_1`, `lag_2`, `lag_24`, `lag_48`, `lag_168` (previous week same hour).
- **Rolling averages (shifted by 1 hour to avoid leakage):** `rolling_mean_24`, `rolling_mean_168`.

### Models
- **Prophet (`ml/prophet_model.py`):** Models trend with daily and weekly seasonality (`yearly_seasonality="auto"`), providing both point forecasts and uncertainty bands (`yhat_lower`, `yhat_upper`).
- **LightGBM (`ml/lightgbm_model.py`):** `LGBMRegressor(n_estimators=350, learning_rate=0.035, num_leaves=20, subsample=0.85, colsample_bytree=0.9, random_state=42)` with recursive 1-step-ahead hourly forecasting.
- **Hybrid Blender (`ml/hybrid_model.py`):** Weighted non-negative combination of Prophet and LightGBM predictions, where `prophet_weight` is chosen strictly on validation MAE.
- **Baseline:** Seasonal-naive previous-week same-hour lag (`t - 168h`).

---

## 5. Model Evaluation Results

### Held-Out Test Metrics (Final 20% Chronological Split)

| Household | Model | MAE (kWh) | RMSE (kWh) | sMAPE (%) | Prophet Weight |
| --- | --- | ---: | ---: | ---: | ---: |
| **H001** | Prophet | 0.1384 | 0.1475 | 35.38% | — |
| **H001** | LightGBM | 0.0264 | 0.0331 | 8.21% | — |
| **H001** | **Hybrid** | **0.0264** | **0.0331** | **8.21%** | **0%** |
| **H001** | Prev. Week Baseline | 0.0498 | 0.0595 | 15.02% | — |
| **H002** | Prophet | 0.1579 | 0.1673 | 32.61% | — |
| **H002** | LightGBM | 0.0243 | 0.0301 | 6.05% | — |
| **H002** | **Hybrid** | **0.0243** | **0.0301** | **6.05%** | **0%** |
| **H002** | Prev. Week Baseline | 0.0553 | 0.0647 | 13.21% | — |
| **H003** | Prophet | 0.1153 | 0.1230 | 37.00% | — |
| **H003** | LightGBM | 0.0237 | 0.0293 | 9.48% | — |
| **H003** | **Hybrid** | **0.0237** | **0.0293** | **9.48%** | **0%** |
| **H003** | Prev. Week Baseline | 0.0397 | 0.0493 | 14.98% | — |

### Validation Metrics (Blend Weight Selection)

| Household | Prophet MAE | LightGBM MAE | Hybrid MAE | Selected Weight |
| --- | ---: | ---: | ---: | ---: |
| **H001** | 0.0789 | 0.0264 | 0.0264 | 0% Prophet / 100% LightGBM |
| **H002** | 0.0872 | 0.0302 | 0.0302 | 0% Prophet / 100% LightGBM |
| **H003** | 0.0804 | 0.0279 | 0.0279 | 0% Prophet / 100% LightGBM |

![Model Performance Comparison](./images/03_model_performance_comparison.png)

> **Why did validation select `0%` Prophet weight?** On this dataset, Prophet exhibits a noticeable upward trend bias over the multi-week horizon, whereas LightGBM's lag and rolling features track both the level and diurnal amplitude tightly. Because `select_blend_weight()` optimizes validation MAE across `[0.0, 1.0]`, it naturally selects pure LightGBM when blending with Prophet does not reduce error.

---

## 6. 24-Hour Forecast & Demand Response Outputs

### Next-24-Hour Forecast Summary (`2024-03-31 00:00` – `2024-03-31 23:00`)

| Household | Total 24h Forecast (kWh) | Mean Hourly (kWh) | Peak Hour Forecast (kWh) | Peak Timestamp |
| --- | ---: | ---: | ---: | --- |
| **H001** | 10.7327 | 0.4472 | 0.7481 | 2024-03-31 19:00 |
| **H002** | 13.1875 | 0.5495 | 0.9420 | 2024-03-31 19:00 |
| **H003** | 8.1751 | 0.3406 | 0.6012 | 2024-03-31 19:00 |

![24-Hour Forecast Comparison](./images/02_forecast_comparison_24h.png)

### Demand Response Peak Detection (75th Percentile Threshold)

![Demand Response Peak Hours](./images/04_demand_response_peak_hours.png)

Each household shows **6 flagged peak hours** above its P75 threshold, concentrated in the evening peak window (`17:00–21:00`) plus the morning peak (`07:00–08:00`). The interactive Demand Response estimator computes:

$$\text{estimated\_incentive} = \max(\text{baseline\_kwh} - \text{actual\_or\_target\_kwh},\; 0) \times \text{rate\_per\_kwh}$$

*Disclaimer: Demand-response outputs are illustrative scenario estimates, not verified utility savings or official incentive payments.*

---

## 7. Backend API Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health status |
| `GET` | `/api/households` | List available household IDs (`H001`, `H002`, `H003`) |
| `GET` | `/api/households/summary` | Per-household totals, avg, min, peak, and `model_trained` status |
| `GET` | `/api/households/{household_id}/history?limit=168` | Recent hourly meter records |
| `POST` | `/api/forecast` | Generate 1–168h Prophet, LightGBM, and Hybrid forecast |
| `GET` | `/api/models/metrics` | All trained model metadata (or one via `?household_id=H001`) |
| `POST` | `/api/demand-response/estimate` | Calculate reduction kWh and estimated incentive |

---

## 8. Frontend Dashboard Pages (React + Vite + React Router)

| Route | Sidebar Item | Implemented Features |
| --- | --- | --- |
| `/` | **Overview** | Household selector, KPI summary cards, 24h forecast comparison chart, peak-demand strip, 7-day historical area chart, and test metrics table |
| `/forecasting` | **Forecasting** | Multi-horizon selector (`12`–`168` h), Prophet vs LightGBM vs Hybrid chart, full hourly forecast table with peak highlight |
| `/households` | **Households** | Summary cards & readiness badges for all meters, total/avg/min/peak consumption, quick links to Overview/Forecast, comparison table |
| `/models` | **Model Performance** | Best-model summary, MAE/RMSE and sMAPE bar charts, validation & test tables, cross-household comparison table |
| `/demand-response` | **Demand Response** | Peak-load chart with adjustable percentile threshold (`P50`/`P75`/`P90`), interactive incentive calculator calling the backend API, flagged peak-hours table |

---

## 9. How to Run the Project

**Terminal 1 — Train all households (if adding new data):**
```powershell
cd D:\TSS\DS-10\EnergyPulse
.\.venv\Scripts\Activate.ps1
python -m ml.train --data dataset/processed/hourly_energy.csv --all --horizon 24
```

**Terminal 2 — Start FastAPI backend:**
```powershell
cd D:\TSS\DS-10\EnergyPulse
.\.venv\Scripts\Activate.ps1
python -m uvicorn backend.app.main:app --reload --port 8000
```
- API Health: http://127.0.0.1:8000/api/health
- Swagger UI: http://127.0.0.1:8000/docs

**Terminal 3 — Start React + Vite frontend:**
```powershell
cd D:\TSS\DS-10\EnergyPulse\frontend
npm install
npm run dev
```
- Dashboard: http://localhost:5173

---

## 10. Key Engineering Fixes & Verification Summary

- Fixed `UnboundLocalError` for `pd` inside `ml/lightgbm_model.py` (`_features_for_last`).
- Fixed Prophet/LightGBM timestamp misalignment in `ml/predict.py` so forecasts always align to the latest history (`2024-03-31`) instead of returning 0 rows.
- Implemented reusable blending utilities in `ml/hybrid_model.py` and added `--all` batch training to `ml/train.py`.
- Added `GET /api/households/summary`, household ID validation, UTF-8 JSON reading, `PROJECT_ROOT`-relative paths, and improved missing-artifact errors.
- Implemented React Router navigation for all 5 sidebar pages with responsive mobile drawer, stale-state clearing on household switch, and cross-browser timestamp parsing.

### Actual Test Results
- `pytest -v`: **10 passed, 0 failed** (including distinct multi-household forecast assertions and summary checks)
- Live FastAPI endpoint probe: **All 7 endpoints verified** (`H001`, `H002`, `H003` all returning distinct 24-row forecasts)
- Frontend production build (`npm run build`): **Passed in `785ms`** (2,862 modules transformed, 0 errors)
- Output image generation: **6/6 real charts saved** inside `reports/images/`
