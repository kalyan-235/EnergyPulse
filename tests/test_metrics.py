from ml.metrics import regression_metrics

def test_metrics_zero_error():
    result = regression_metrics([1, 2, 3], [1, 2, 3])
    assert result["mae"] == 0
    assert result["rmse"] == 0
    assert result["smape"] == 0
