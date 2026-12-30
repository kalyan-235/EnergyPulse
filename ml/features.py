"""Leakage-aware features for one household's hourly series."""
import pandas as pd

def make_features(series: pd.DataFrame) -> pd.DataFrame:
    df = series[["ds", "y"]].copy().sort_values("ds").reset_index(drop=True)
    dt = pd.to_datetime(df["ds"])
    df["hour"] = dt.dt.hour
    df["dayofweek"] = dt.dt.dayofweek
    df["day"] = dt.dt.day
    df["month"] = dt.dt.month
    df["is_weekend"] = (dt.dt.dayofweek >= 5).astype(int)
    for lag in (1, 2, 24, 48, 168):
        df[f"lag_{lag}"] = df["y"].shift(lag)
    for window in (24, 168):
        df[f"rolling_mean_{window}"] = df["y"].shift(1).rolling(window).mean()
    return df.dropna().reset_index(drop=True)

FEATURES = [
    "hour", "dayofweek", "day", "month", "is_weekend",
    "lag_1", "lag_2", "lag_24", "lag_48", "lag_168",
    "rolling_mean_24", "rolling_mean_168"
]
