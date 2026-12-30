from pathlib import Path
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATA_PATH = PROJECT_ROOT / "dataset" / "processed" / "hourly_energy.csv"
MODEL_DIR = PROJECT_ROOT / "ml" / "saved_models"

def load_hourly():
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Processed dataset not found: {DATA_PATH}")
    return pd.read_csv(DATA_PATH, parse_dates=["ds"])

def households():
    df = load_hourly()
    return sorted(df["household_id"].astype(str).unique().tolist())

def _is_model_trained(household_id: str) -> bool:
    return all(
        (MODEL_DIR / f"{household_id}_{suffix}").exists()
        for suffix in ("metadata.json", "lightgbm.joblib", "prophet.json")
    )

def household_summaries():
    df = load_hourly()
    df["household_id"] = df["household_id"].astype(str)
    summaries = []
    for hid, group in df.groupby("household_id"):
        ordered = group.sort_values("ds")
        peak_row = ordered.loc[ordered["y"].idxmax()]
        summaries.append({
            "household_id": hid,
            "records": int(len(ordered)),
            "start_ds": str(ordered["ds"].min()),
            "end_ds": str(ordered["ds"].max()),
            "total_kwh": round(float(ordered["y"].sum()), 4),
            "average_kwh": round(float(ordered["y"].mean()), 4),
            "min_kwh": round(float(ordered["y"].min()), 4),
            "peak_kwh": round(float(peak_row["y"]), 4),
            "peak_ds": str(peak_row["ds"]),
            "model_trained": _is_model_trained(hid),
        })
    return sorted(summaries, key=lambda x: x["household_id"])

def history(household_id: str, limit: int = 500):
    df = load_hourly()
    part = df[df["household_id"].astype(str) == str(household_id)].sort_values("ds").tail(limit).copy()
    part["ds"] = part["ds"].astype(str)
    return part.to_dict(orient="records")
