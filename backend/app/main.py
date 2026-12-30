from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.routes.api import router

app = FastAPI(
    title="EnergyPulse API",
    description="Household electricity load forecasting with Prophet and LightGBM",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)

@app.get("/")
def root():
    return {"message": "EnergyPulse API is running", "docs": "/docs"}
