"""
Transaction history & detail inspection endpoints.
"""

from __future__ import annotations

import json
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session, joinedload

from backend.database.connection import get_db
from backend.models.db_models import FraudPrediction, Transaction, User
from backend.services.auth_service import get_current_user


router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


def _serialize_transaction(tx: Transaction, include_details: bool = False) -> dict:
    pred = tx.prediction
    base = {
        "id": tx.id,
        "transaction_code": tx.transaction_code,
        "user_id": tx.user_id,
        "user_email": tx.user.email if tx.user else None,
        "step": tx.step,
        "type": tx.tx_type,
        "amount": round(float(tx.amount), 2),
        "oldbalanceOrg": round(float(tx.oldbalance_orig), 2),
        "newbalanceOrig": round(float(tx.newbalance_orig), 2),
        "oldbalanceDest": round(float(tx.oldbalance_dest), 2),
        "newbalanceDest": round(float(tx.newbalance_dest), 2),
        "prediction": pred.prediction if pred else "Unknown",
        "fraud_probability": round(float(pred.fraud_probability), 4) if pred else 0.0,
        "fraud_probability_pct": round(float(pred.fraud_probability) * 100.0, 2) if pred else 0.0,
        "risk_score": round(float(pred.risk_score), 2) if pred else 0.0,
        "risk_category": pred.risk_category if pred else "UNKNOWN",
        "status": pred.status if pred else "UNKNOWN",
        "source_mode": tx.source_mode,
        "is_demo_data": bool(tx.is_demo_data),
        "created_at": tx.created_at.isoformat(),
    }
    if include_details and pred:
        base["model_name"] = pred.model_name
        base["contributing_factors"] = json.loads(pred.contributing_factors_json or "[]")
        base["engineered_summary"] = json.loads(pred.engineered_summary_json or "{}")
        base["alerts"] = [
            {
                "id": a.id,
                "severity": a.severity,
                "title": a.title,
                "description": a.description,
                "alert_status": a.alert_status,
                "created_at": a.created_at.isoformat(),
            }
            for a in tx.alerts
        ]
    return base


@router.get("")
def list_transactions(
    search: str = Query(default="", max_length=100),
    tx_type: str = Query(default="ALL"),
    prediction: str = Query(default="ALL"),
    risk_category: str = Query(default="ALL"),
    sort_by: str = Query(default="created_at", pattern="^(created_at|amount|risk_score|step)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Transaction)
        .join(FraudPrediction, Transaction.id == FraudPrediction.transaction_id)
        .options(joinedload(Transaction.prediction), joinedload(Transaction.user))
    )

    # Regular users see their own submissions + labeled demo records; admins see all
    if current_user.role != "admin":
        query = query.filter(
            or_(Transaction.user_id == current_user.id, Transaction.is_demo_data.is_(True))
        )

    if search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Transaction.transaction_code.ilike(term),
                Transaction.tx_type.ilike(term),
                FraudPrediction.prediction.ilike(term),
            )
        )

    if tx_type != "ALL":
        query = query.filter(Transaction.tx_type == tx_type.upper())

    if prediction != "ALL":
        query = query.filter(FraudPrediction.prediction == prediction)

    if risk_category != "ALL":
        query = query.filter(FraudPrediction.risk_category == risk_category.upper())

    sort_map = {
        "created_at": Transaction.created_at,
        "amount": Transaction.amount,
        "risk_score": FraudPrediction.risk_score,
        "step": Transaction.step,
    }
    sort_col = sort_map.get(sort_by, Transaction.created_at)
    order_fn = desc if sort_order == "desc" else asc
    query = query.order_by(order_fn(sort_col))

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
        "items": [_serialize_transaction(tx, include_details=False) for tx in items],
    }


@router.get("/{transaction_id}")
def get_transaction_detail(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tx = (
        db.query(Transaction)
        .options(
            joinedload(Transaction.prediction),
            joinedload(Transaction.alerts),
            joinedload(Transaction.user),
        )
        .filter(Transaction.id == transaction_id)
        .first()
    )
    if tx is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")

    if current_user.role != "admin" and not tx.is_demo_data and tx.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to inspect this transaction.",
        )

    return _serialize_transaction(tx, include_details=True)
