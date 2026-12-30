"""Hybrid Prophet + LightGBM blending utilities."""
from __future__ import annotations
import numpy as np
from ml.metrics import regression_metrics


def blend_predictions(prophet_pred, lightgbm_pred, prophet_weight: float) -> np.ndarray:
    """Compute non-negative weighted blend of Prophet and LightGBM predictions."""
    w = float(prophet_weight)
    if not (0.0 <= w <= 1.0):
        raise ValueError("prophet_weight must be between 0.0 and 1.0.")
    p = np.asarray(prophet_pred, dtype=float)
    l = np.asarray(lightgbm_pred, dtype=float)
    return np.clip(w * p + (1.0 - w) * l, 0.0, None)


def select_blend_weight(actual, prophet_pred, lightgbm_pred) -> tuple[float, dict[str, float]]:
    """Select the Prophet weight in [0.0, 1.0] minimizing validation MAE."""
    best_weight = 1.0
    best_metrics = None
    best_mae = float("inf")
    for w in (i / 10 for i in range(11)):
        blended = blend_predictions(prophet_pred, lightgbm_pred, w)
        metrics = regression_metrics(actual, blended)
        if metrics["mae"] < best_mae:
            best_mae = metrics["mae"]
            best_weight = w
            best_metrics = metrics
    return float(best_weight), best_metrics
