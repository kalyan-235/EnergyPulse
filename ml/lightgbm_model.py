"""LightGBM training and recursive hourly forecasting."""
import lightgbm as lgb
import pandas as pd
from ml.features import make_features, FEATURES

def fit_lightgbm(train_series: pd.DataFrame):
    features = make_features(train_series)
    if len(features) < 200:
        raise ValueError("At least 200 feature-ready hourly rows are recommended for LightGBM.")
    model = lgb.LGBMRegressor(
        n_estimators=350, learning_rate=0.035, num_leaves=20,
        max_depth=-1, subsample=0.85, colsample_bytree=0.9,
        random_state=42, verbosity=-1
    )
    model.fit(features[FEATURES], features["y"])
    return model

def recursive_forecast(model, history: pd.DataFrame, periods: int):
    hist = history[["ds", "y"]].copy().sort_values("ds").reset_index(drop=True)
    if len(hist) < 169:
        raise ValueError("At least 169 hourly observations are required for LightGBM lags.")
    outputs = []
    for _ in range(periods):
        next_ds = pd.to_datetime(hist["ds"].iloc[-1]) + pd.Timedelta(hours=1)
        temp = pd.concat([hist, pd.DataFrame([{"ds": next_ds, "y": float("nan")}])], ignore_index=True)
        row = _features_for_last(temp)
        pred = max(0.0, float(model.predict(row[FEATURES])[0]))
        outputs.append({"ds": next_ds, "prediction": pred})
        hist = pd.concat([hist, pd.DataFrame([{"ds": next_ds, "y": pred}])], ignore_index=True)
    return pd.DataFrame(outputs)

def _features_for_last(df: pd.DataFrame) -> pd.DataFrame:
    if len(df) < 169:
        raise ValueError("At least 169 rows (168 history hours + target hour) are required.")
    row = df.iloc[-1]
    dt = pd.to_datetime(row["ds"])
    vals = {
        "hour": int(dt.hour),
        "dayofweek": int(dt.dayofweek),
        "day": int(dt.day),
        "month": int(dt.month),
        "is_weekend": int(dt.dayofweek >= 5),
        "lag_1": float(df["y"].iloc[-2]),
        "lag_2": float(df["y"].iloc[-3]),
        "lag_24": float(df["y"].iloc[-25]),
        "lag_48": float(df["y"].iloc[-49]),
        "lag_168": float(df["y"].iloc[-169]),
        "rolling_mean_24": float(df["y"].iloc[-25:-1].mean()),
        "rolling_mean_168": float(df["y"].iloc[-169:-1].mean()),
    }
    return pd.DataFrame([vals])
