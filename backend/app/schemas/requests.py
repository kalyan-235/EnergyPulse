from pydantic import BaseModel, Field

class ForecastRequest(BaseModel):
    household_id: str = Field(min_length=1, max_length=100)
    periods: int = Field(default=24, ge=1, le=168)

class IncentiveRequest(BaseModel):
    baseline_kwh: float = Field(ge=0)
    actual_or_target_kwh: float = Field(ge=0)
    rate_per_kwh: float = Field(ge=0)
