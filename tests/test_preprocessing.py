import pandas as pd
from ml.preprocessing import aggregate_hourly

def test_half_hour_energy_is_summed_to_hour():
    raw = pd.DataFrame({
        "household_id": ["H1", "H1", "H1"],
        "timestamp": pd.to_datetime(["2024-01-01 06:00", "2024-01-01 06:30", "2024-01-01 07:00"]),
        "energy_kwh": [0.2, 0.3, 0.4]
    })
    out = aggregate_hourly(raw)
    assert len(out) == 2
    assert abs(out.iloc[0]["y"] - 0.5) < 1e-9
