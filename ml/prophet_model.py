"""Prophet model wrapper."""
from prophet import Prophet

def fit_prophet(train, daily=True, weekly=True):
    model = Prophet(daily_seasonality=daily, weekly_seasonality=weekly, yearly_seasonality="auto")
    model.fit(train[["ds", "y"]])
    return model

def forecast_prophet(model, periods: int, freq: str = "h", future_ds=None):
    if future_ds is not None:
        import pandas as pd
        future = pd.DataFrame({"ds": pd.to_datetime(future_ds)})
    else:
        future = model.make_future_dataframe(periods=periods, freq=freq, include_history=False)
    forecast = model.predict(future)
    return forecast[["ds", "yhat", "yhat_lower", "yhat_upper"]].rename(columns={"yhat": "prediction"})
