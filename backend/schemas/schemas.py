"""
Pydantic validation schemas for FraudGuard AI REST API.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, EmailStr, Field, field_validator


TxType = Literal["PAYMENT", "TRANSFER", "CASH_IN", "CASH_OUT", "DEBIT"]


# --- Auth ---
class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserResponse


class AdminUserUpdateRequest(BaseModel):
    role: Literal["admin", "user"] | None = None
    is_active: bool | None = None


class AlertUpdateRequest(BaseModel):
    alert_status: Literal["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"]


# --- Prediction ---
class TransactionPredictRequest(BaseModel):
    type: TxType
    amount: float = Field(..., gt=0, le=100_000_000)
    step: int = Field(..., ge=1, le=10000)
    oldbalanceOrg: float = Field(..., ge=0, le=1_000_000_000)
    newbalanceOrig: float = Field(..., ge=0, le=1_000_000_000)
    oldbalanceDest: float = Field(..., ge=0, le=1_000_000_000)
    newbalanceDest: float = Field(..., ge=0, le=1_000_000_000)
    suspicious_threshold: float | None = Field(default=None, ge=0.05, le=0.90)
    high_risk_threshold: float | None = Field(default=None, ge=0.10, le=0.99)

    @field_validator("type", mode="before")
    @classmethod
    def normalize_type(cls, value: Any) -> str:
        return str(value).strip().upper()


class ContributingFactor(BaseModel):
    feature: str
    display_name: str
    impact: float
    direction: str
    description: str


class PredictionResponse(BaseModel):
    transaction_id: int
    transaction_code: str
    model_name: str
    fraud_probability: float
    fraud_probability_pct: float
    risk_score: float
    prediction: str
    risk_category: str
    status: str
    thresholds_used: dict[str, float]
    contributing_factors: list[ContributingFactor]
    engineered_summary: dict[str, Any]
    alert_created: bool
    created_at: datetime


class BatchRowResult(BaseModel):
    row_index: int
    transaction_code: str
    type: str
    amount: float
    step: int
    fraud_probability_pct: float
    risk_score: float
    prediction: str
    risk_category: str
    status: str


class BatchPredictResponse(BaseModel):
    total_rows: int
    fraudulent_count: int
    suspicious_count: int
    legitimate_count: int
    total_amount: float
    flagged_amount: float
    model_name: str
    results: list[BatchRowResult]
    csv_content: str
