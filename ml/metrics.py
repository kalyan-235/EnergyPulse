import numpy as np

def regression_metrics(actual, predicted):
    y = np.asarray(actual, dtype=float)
    p = np.asarray(predicted, dtype=float)
    mae = float(np.mean(np.abs(y-p)))
    rmse = float(np.sqrt(np.mean((y-p)**2)))
    denom = np.abs(y) + np.abs(p)
    smape = float(np.mean(np.where(denom == 0, 0, 2*np.abs(y-p)/denom))*100)
    return {"mae": mae, "rmse": rmse, "smape": smape}
