from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_households():
    response = client.get("/api/households")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data["households"], list)
    assert "H001" in data["households"]

def test_households_summary():
    response = client.get("/api/households/summary")
    assert response.status_code == 200
    items = response.json()["households"]
    ids = [x["household_id"] for x in items]
    assert ids == ["H001", "H002", "H003"]
    for item in items:
        assert item["records"] > 0
        assert item["total_kwh"] > 0
        assert item["average_kwh"] > 0
        assert item["peak_kwh"] >= item["average_kwh"]
        assert item["model_trained"] is True

def test_history_valid_and_missing():
    ok = client.get("/api/households/H001/history?limit=10")
    assert ok.status_code == 200
    body = ok.json()
    assert body["household_id"] == "H001"
    assert len(body["history"]) == 10
    assert isinstance(body["history"][0]["ds"], str)

    missing = client.get("/api/households/DOES_NOT_EXIST/history")
    assert missing.status_code == 404

def test_metrics_all_and_missing():
    all_res = client.get("/api/models/metrics")
    assert all_res.status_code == 200
    assert "models" in all_res.json()

    missing = client.get("/api/models/metrics?household_id=DOES_NOT_EXIST")
    assert missing.status_code == 404

def test_forecast_all_households_are_distinct():
    first_preds = {}
    for hid in ("H001", "H002", "H003"):
        res = client.post("/api/forecast", json={"household_id": hid, "periods": 24})
        assert res.status_code == 200
        body = res.json()
        assert body["household_id"] == hid
        assert len(body["forecast"]) == 24
        first_preds[hid] = round(body["forecast"][0]["prediction"], 6)
    assert len(set(first_preds.values())) == 3

def test_forecast_missing_model_and_validation():
    missing = client.post("/api/forecast", json={"household_id": "DOES_NOT_EXIST", "periods": 24})
    assert missing.status_code == 404

    invalid = client.post("/api/forecast", json={"household_id": "H001", "periods": 0})
    assert invalid.status_code == 422

def test_incentive_estimate():
    response = client.post("/api/demand-response/estimate", json={
        "baseline_kwh": 2.5, "actual_or_target_kwh": 1.8, "rate_per_kwh": 5
    })
    assert response.status_code == 200
    assert response.json()["estimated_incentive"] == 3.5
