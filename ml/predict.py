"""Load trained artifacts and generate future hourly predictions."""
from pathlib import Path
import json
import joblib
import pandas as pd
from prophet.serialize import model_from_json
from ml.prophet_model import forecast_prophet
from ml.lightgbm_model import recursive_forecast
from ml.hybrid_model import blend_predictions

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = PROJECT_ROOT / "ml" / "saved_models"
DATA_PATH = PROJECT_ROOT / "dataset" / "processed" / "hourly_energy.csv"

def _validate_household_id(household_id: str) -> str:
    hid = str(household_id).strip()
    if not hid or "/" in hid or "\\" in hid or ".." in hid:
        raise ValueError("Invalid household_id.")
    return hid

def forecast_household(household_id: str, periods: int = 24):
    hid = _validate_household_id(household_id)
    if periods < 1 or periods > 168:
        raise ValueError("periods must be between 1 and 168.")
    meta_path = MODEL_DIR / f"{hid}_metadata.json"
    lgb_path = MODEL_DIR / f"{hid}_lightgbm.joblib"
    p_path = MODEL_DIR / f"{hid}_prophet.json"
    missing = [p.name for p in [meta_path, lgb_path, p_path] if not p.exists()]
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Processed dataset not found: {DATA_PATH}. Run preprocessing first.")
    if missing:
        raise FileNotFoundError(
            f"Model artifacts not found for household '{hid}' ({', '.join(missing)}). "
            f"Run: python -m ml.train --data dataset/processed/hourly_energy.csv --household {hid} --horizon 24"
        )
    metadata = json.loads(meta_path.read_text(encoding="utf-8"))
    history_all = pd.read_csv(DATA_PATH, parse_dates=["ds"])
    history = history_all[history_all["household_id"].astype(str) == hid][["ds", "y"]].dropna().sort_values("ds").reset_index(drop=True)
    if len(history) < 169:
        raise ValueError("At least 169 hourly observations are required for LightGBM lags.")
    prophet = model_from_json(p_path.read_text(encoding="utf-8"))
    lgbm = joblib.load(lgb_path)
    l = recursive_forecast(lgbm, history, periods)
    p = forecast_prophet(prophet, periods, future_ds=l["ds"])
    p["prediction"] = p["prediction"].clip(lower=0)
    w = float(metadata["prophet_weight"])
    result = p[["ds", "prediction"]].merge(l, on="ds", suffixes=("_prophet", "_lightgbm"))
    if result.empty:
        raise ValueError("Could not align Prophet and LightGBM forecast timestamps.")
    result["prediction"] = blend_predictions(result["prediction_prophet"], result["prediction_lightgbm"], w)
    result["yhat_lower"] = p["yhat_lower"].to_numpy()
    result["yhat_upper"] = p["yhat_upper"].to_numpy()
    return result[["ds", "prediction", "prediction_prophet", "prediction_lightgbm", "yhat_lower", "yhat_upper"]]
