from fastapi import APIRouter, HTTPException
from backend.app.schemas.requests import ForecastRequest, IncentiveRequest
from backend.app.services.data_service import households, household_summaries, history
from ml.predict import forecast_household
import json
from pathlib import Path

router = APIRouter(prefix="/api", tags=["EnergyPulse"])
PROJECT_ROOT = Path(__file__).resolve().parents[3]
MODEL_DIR = PROJECT_ROOT / "ml" / "saved_models"

def _validate_household_id(household_id: str) -> str:
    hid = str(household_id).strip()
    if not hid or "/" in hid or "\\" in hid or ".." in hid:
        raise HTTPException(status_code=400, detail="Invalid household_id.")
    return hid

@router.get("/health")
def health():
    return {"status": "ok", "service": "EnergyPulse API"}

@router.get("/households")
def get_households():
    try:
        return {"households": households()}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

@router.get("/households/summary")
def get_households_summary():
    try:
        return {"households": household_summaries()}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

@router.get("/households/{household_id}/history")
def get_history(household_id: str, limit: int = 500):
    hid = _validate_household_id(household_id)
    try:
        rows = history(hid, min(max(limit, 1), 5000))
        if not rows:
            raise HTTPException(status_code=404, detail="Household not found")
        return {"household_id": hid, "history": rows}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

@router.post("/forecast")
def forecast(req: ForecastRequest):
    hid = _validate_household_id(req.household_id)
    try:
        df = forecast_household(hid, req.periods)
        rows = df.copy()
        rows["ds"] = rows["ds"].astype(str)
        meta_path = MODEL_DIR / f"{hid}_metadata.json"
        prophet_weight = None
        if meta_path.exists():
            prophet_weight = json.loads(meta_path.read_text(encoding="utf-8")).get("prophet_weight")
        return {
            "household_id": hid,
            "periods": req.periods,
            "prophet_weight": prophet_weight,
            "forecast": rows.to_dict(orient="records"),
        }
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

@router.get("/models/metrics")
def metrics(household_id: str | None = None):
    if household_id is None:
        if not MODEL_DIR.exists():
            return {"models": []}
        items = [
            json.loads(p.read_text(encoding="utf-8"))
            for p in sorted(MODEL_DIR.glob("*_metadata.json"))
        ]
        return {"models": items}
    hid = _validate_household_id(household_id)
    path = MODEL_DIR / f"{hid}_metadata.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="No model metrics found. Train the household model first.")
    return json.loads(path.read_text(encoding="utf-8"))

@router.post("/demand-response/estimate")
def estimate(req: IncentiveRequest):
    reduction = max(req.baseline_kwh - req.actual_or_target_kwh, 0.0)
    return {
        "estimated_reduction_kwh": round(reduction, 4),
        "rate_per_kwh": req.rate_per_kwh,
        "estimated_incentive": round(reduction * req.rate_per_kwh, 2),
        "notice": "Illustrative estimate only; not an official utility payment or verified saving."
    }
