"""Data validation and interval-to-hourly aggregation for EnergyPulse."""
from __future__ import annotations
import argparse
from pathlib import Path
import pandas as pd

REQUIRED = {"household_id", "timestamp", "energy_kwh"}

def load_meter_data(path: str | Path) -> pd.DataFrame:
    df = pd.read_csv(path)
    missing = REQUIRED - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")
    df = df[list(REQUIRED)].copy()
    df["household_id"] = df["household_id"].astype(str)
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df["energy_kwh"] = pd.to_numeric(df["energy_kwh"], errors="coerce")
    df = df.dropna(subset=["household_id", "timestamp", "energy_kwh"])
    df = df[df["energy_kwh"] >= 0]
    df = df.drop_duplicates(subset=["household_id", "timestamp"])
    return df.sort_values(["household_id", "timestamp"]).reset_index(drop=True)

def aggregate_hourly(df: pd.DataFrame) -> pd.DataFrame:
    """Sum interval-energy kWh readings within each clock hour."""
    data = df.copy()
    data["timestamp"] = pd.to_datetime(data["timestamp"])
    data["timestamp"] = data["timestamp"].dt.floor("h")
    hourly = (data.groupby(["household_id", "timestamp"], as_index=False)["energy_kwh"]
              .sum().sort_values(["household_id", "timestamp"]))
    return hourly.rename(columns={"timestamp": "ds", "energy_kwh": "y"})

def preprocess_file(input_path: str | Path, output_path: str | Path) -> pd.DataFrame:
    raw = load_meter_data(input_path)
    hourly = aggregate_hourly(raw)
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    hourly.to_csv(output_path, index=False)
    return hourly

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    args = p.parse_args()
    result = preprocess_file(args.input, args.output)
    print(f"Saved {len(result):,} hourly rows to {args.output}")

if __name__ == "__main__":
    main()
