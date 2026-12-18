"""
FraudGuard AI — FastAPI Application Entrypoint.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
import sys

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.config import get_settings
from backend.database.connection import Base, SessionLocal, engine
from backend.database.seed import seed_database
from backend.routes import admin, auth, dashboard, predict, transactions
from backend.services.ml_service import get_predictor


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Warm up ML pipeline on startup
    get_predictor()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


settings = get_settings()

app = FastAPI(
    title="FraudGuard AI — Digital Payment Fraud Detection API",
    description=(
        "REST API for real-time digital payment fraud detection, SHAP-based explainability, "
        "CSV batch screening, analytics, and RBAC security monitoring."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(predict.router)
app.include_router(transactions.router)
app.include_router(dashboard.router)
app.include_router(admin.router)


@app.get("/api/health", tags=["System"])
def health_check():
    predictor = get_predictor()
    return {
        "status": "healthy",
        "service": settings.app_name,
        "selected_model": predictor.model_name,
        "thresholds": {
            "suspicious": settings.suspicious_threshold,
            "high_risk": settings.high_risk_threshold,
        },
    }
