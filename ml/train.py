"""Train Prophet and LightGBM for a single household; save models and metrics."""
from __future__ import annotations
import argparse, json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from ml.prophet_model import fit_prophet, forecast_prophet
from ml.lightgbm_model import fit_lightgbm, recursive_forecast
from ml.hybrid_model import blend_predictions, select_blend_weight
from ml.metrics import regression_metrics

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = PROJECT_ROOT / "ml" / "saved_models"
DEFAULT_DATA_PATH = PROJECT_ROOT / "dataset" / "processed" / "hourly_energy.csv"

def train(data_path, household_id, horizon=24):
    path = Path(data_path)
    if not path.exists() and not path.is_absolute():
        candidate = PROJECT_ROOT / path
        if candidate.exists():
            path = candidate
    if not path.exists():
        raise FileNotFoundError(f"Processed dataset not found: {data_path}")
    df = pd.read_csv(path, parse_dates=["ds"])
    series = df[df["household_id"].astype(str) == str(household_id)][["ds", "y"]].dropna().sort_values("ds").reset_index(drop=True)
    if series.empty:
        available = sorted(df["household_id"].astype(str).unique().tolist())
        raise ValueError(f"Household '{household_id}' not found. Available households: {available}")
    if len(series) < 24*14 + 200:
        raise ValueError("Not enough hourly history. Provide at least about 2 weeks plus 200 feature-ready hours.")
    # Chronological split: final 20% is test; preceding 15% is validation.
    n = len(series)
    test_start = int(n*0.80)
    val_start = int(n*0.65)
    train_series = series.iloc[:val_start].copy()
    val_series = series.iloc[val_start:test_start].copy()
    test_series = series.iloc[test_start:].copy()
    if len(val_series) < horizon or len(test_series) < horizon:
        raise ValueError("Validation and test windows must each contain at least the forecast horizon.")

    prophet = fit_prophet(train_series)
    p_val = np.clip(forecast_prophet(prophet, len(val_series), future_ds=val_series["ds"])["prediction"].to_numpy(), 0.0, None)
    lgbm = fit_lightgbm(train_series)
    l_val = recursive_forecast(lgbm, train_series, len(val_series))["prediction"].to_numpy()
    y_val = val_series["y"].to_numpy()
    p_metrics = regression_metrics(y_val, p_val)
    l_metrics = regression_metrics(y_val, l_val)

    # Choose blend weight strictly on validation data before touching the held-out test set.
    weight_prophet, h_val_metrics = select_blend_weight(y_val, p_val, l_val)

    # Refit candidate models on train + validation before held-out test evaluation.
    fit_series = series.iloc[:test_start].copy()
    prophet_final = fit_prophet(fit_series)
    lgbm_final = fit_lightgbm(fit_series)
    p_test = np.clip(forecast_prophet(prophet_final, len(test_series), future_ds=test_series["ds"])["prediction"].to_numpy(), 0.0, None)
    l_test = recursive_forecast(lgbm_final, fit_series, len(test_series))["prediction"].to_numpy()
    y_test = test_series["y"].to_numpy()
    blend_test = blend_predictions(p_test, l_test, weight_prophet)
    # Seasonal-naive baseline uses the previous week's same hour (168h rolling lag).
    test_metrics = {
        "prophet": regression_metrics(y_test, p_test),
        "lightgbm": regression_metrics(y_test, l_test),
        "hybrid": regression_metrics(y_test, blend_test),
        "baseline_previous_week": regression_metrics(
            y_test,
            pd.Series(fit_series["y"].to_list() + y_test.tolist()).shift(168).iloc[-len(y_test):].fillna(fit_series["y"].iloc[-1]).to_numpy()
        ),
    }

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(lgbm_final, MODEL_DIR / f"{household_id}_lightgbm.joblib")
    # Prophet model serialization is supported via model_to_json.
    from prophet.serialize import model_to_json
    (MODEL_DIR / f"{household_id}_prophet.json").write_text(model_to_json(prophet_final), encoding="utf-8")
    metadata = {
        "household_id": str(household_id),
        "horizon_default": int(horizon),
        "prophet_weight": float(weight_prophet),
        "validation_metrics": {"prophet": p_metrics, "lightgbm": l_metrics, "hybrid": h_val_metrics},
        "test_metrics": test_metrics,
        "trained_through": str(fit_series["ds"].max()),
        "history_rows": int(len(fit_series))
    }
    (MODEL_DIR / f"{household_id}_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(json.dumps(metadata, indent=2))
    return metadata

def train_all(data_path, horizon=24):
    """Discover all household IDs in the processed dataset and train each one."""
    path = Path(data_path)
    if not path.exists() and not path.is_absolute():
        candidate = PROJECT_ROOT / path
        if candidate.exists():
            path = candidate
    if not path.exists():
        raise FileNotFoundError(f"Processed dataset not found: {data_path}")
    df = pd.read_csv(path, usecols=["household_id"])
    household_ids = sorted(df["household_id"].astype(str).unique().tolist())
    if not household_ids:
        raise ValueError(f"No households found in dataset: {path}")
    results = {}
    for hid in household_ids:
        print(f"=== Training household {hid} ===")
        results[hid] = train(path, hid, horizon=horizon)
    return results

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(DEFAULT_DATA_PATH))
    group = ap.add_mutually_exclusive_group(required=True)
    group.add_argument("--household", help="Single household ID to train (e.g., H001).")
    group.add_argument("--all", action="store_true", help="Train all households found in the dataset.")
    ap.add_argument("--horizon", type=int, default=24)
    args = ap.parse_args()
    if args.all:
        train_all(args.data, args.horizon)
    else:
        train(args.data, args.household, args.horizon)

if __name__ == "__main__":
    main()
