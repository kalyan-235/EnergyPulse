# EnergyPulse — Smart Meter Household Electricity Load Forecaster

EnergyPulse is an educational Data Science / ML application that forecasts hourly household electricity consumption using Prophet and LightGBM. It includes a reproducible ML pipeline, FastAPI backend, and React + Vite dashboard.

> **Important:** The repository includes a synthetic demo dataset so the application can be tested immediately. Synthetic data is only for software demonstration, not evidence of real-world forecasting accuracy. Replace it with a properly licensed smart-meter dataset before academic evaluation.

## Features
- Validate and aggregate interval readings into hourly kWh.
- Explore household consumption patterns.
- Train a seasonal-naive baseline, Prophet, and LightGBM.
- Compare models using chronological train/validation/test splits.
- Generate a next-24-hour forecast.
- Flag forecast peak hours using a household-specific threshold.
- Estimate demand-response incentives from user-provided assumptions.
- View results in a React dashboard.

## Requirements
- Python 3.11 or 3.12 recommended.
- Node.js LTS and npm.
- 8 GB RAM minimum; 16 GB recommended for larger datasets.
- No GPU required.

## 1. Backend and ML setup (Windows PowerShell)

From the project root:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If Prophet installation fails, use a clean Python 3.11/3.12 environment and follow the current Prophet installation documentation.

## 2. Prepare data

A demo dataset is included at `dataset/raw/demo_smart_meter.csv`.

Expected CSV columns:
- `household_id`
- `timestamp`
- `energy_kwh`

`energy_kwh` must represent energy consumed during the interval, not instantaneous kW. The preprocessing pipeline sums interval kWh values into hourly kWh.

For your real dataset, copy the licensed CSV into `dataset/raw/` and run:

```powershell
python -m ml.preprocessing --input dataset/raw/your_meter_data.csv --output dataset/processed/hourly_energy.csv
```

## 3. Train and evaluate

```powershell
python -m ml.train --data dataset/processed/hourly_energy.csv --household H001 --horizon 24
python -m ml.evaluate --data dataset/processed/hourly_energy.csv --household H001
```

Training saves model files and metadata under `ml/saved_models/`. It creates Prophet and LightGBM models and selects a validation-weighted blend only if the blend performs better than the best individual model on validation data.

## 4. Run API

Open a terminal in the project root:

```powershell
uvicorn backend.app.main:app --reload --port 8000
```

Open:
- API health: http://127.0.0.1:8000/api/health
- Swagger docs: http://127.0.0.1:8000/docs

## 5. Run frontend

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

## API endpoints
- `GET /api/health`
- `GET /api/households`
- `GET /api/households/{household_id}/history`
- `POST /api/forecast`
- `GET /api/models/metrics`
- `POST /api/demand-response/estimate`

## Forecasting design
- Prophet models trend and recurring seasonality.
- LightGBM learns from calendar, lag and rolling features.
- Baseline uses the previous week's same hour.
- Data is split chronologically; random shuffling is not used.
- The final test set is held out from model/weight selection.
- The current training script is a practical minor-project baseline, not a production grid forecasting system.

## Demand-response estimate
The incentive calculator is a scenario estimator:
`estimated_incentive = max(baseline_kwh - actual_or_target_kwh, 0) * rate_per_kwh`.
It is not an official utility payment or verified savings calculation. Real programmes require programme-specific baselines, event rules, tariff terms and validated meter readings.

## Tests

```powershell
pytest -q
```

## Suggested real dataset
Consider the Low Carbon London smart-meter dataset or UCI Individual Household Electric Power Consumption. Verify the current download, data dictionary, units, licence and permitted use. The UCI dataset is a single-household dataset; multi-household experiments need a dataset with household identifiers.

## Project structure
See the supplied folders. Notebooks are starter notebooks that call the reusable ML modules where possible.
