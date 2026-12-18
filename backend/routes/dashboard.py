"""
Dashboard KPIs, Fraud Analytics, and ML Model Metrics routes.
All metrics come directly from persisted database records and saved ML evaluation JSON.
"""

from __future__ import annotations

from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session, joinedload

from backend.database.connection import get_db
from backend.models.db_models import FraudPrediction, Transaction, User
from backend.services.auth_service import get_current_user
from backend.services.ml_service import get_predictor


router = APIRouter(prefix="/api", tags=["Dashboard & Analytics"])


def _scoped_transactions(db: Session, user: User) -> list[Transaction]:
    query = (
        db.query(Transaction)
        .options(joinedload(Transaction.prediction))
        .order_by(Transaction.created_at.asc())
    )
    if user.role != "admin":
        query = query.filter(
            or_(Transaction.user_id == user.id, Transaction.is_demo_data.is_(True))
        )
    return query.all()


@router.get("/dashboard/stats")
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    transactions = _scoped_transactions(db, current_user)

    total = len(transactions)
    legit = 0
    fraud = 0
    suspicious = 0
    total_amount = 0.0
    fraud_amount = 0.0
    demo_count = 0
    live_count = 0

    type_agg = defaultdict(lambda: {"type": "", "count": 0, "fraud_count": 0, "suspicious_count": 0, "amount": 0.0})
    hourly_agg = defaultdict(lambda: {"bucket": "", "total": 0, "fraud": 0, "suspicious": 0, "legit": 0, "volume": 0.0})

    recent_suspicious = []
    fraud_amounts_series = []

    for tx in transactions:
        pred = tx.prediction
        pred_label = pred.prediction if pred else "Legitimate"
        risk_score = float(pred.risk_score) if pred else 0.0
        amt = float(tx.amount)

        total_amount += amt
        if tx.is_demo_data:
            demo_count += 1
        else:
            live_count += 1

        if pred_label == "Fraudulent":
            fraud += 1
            fraud_amount += amt
            fraud_amounts_series.append(
                {
                    "transaction_code": tx.transaction_code,
                    "type": tx.tx_type,
                    "amount": round(amt, 2),
                    "risk_score": round(risk_score, 2),
                }
            )
        elif pred_label == "Suspicious":
            suspicious += 1
        else:
            legit += 1

        if pred_label in ("Fraudulent", "Suspicious"):
            recent_suspicious.append(
                {
                    "id": tx.id,
                    "transaction_code": tx.transaction_code,
                    "type": tx.tx_type,
                    "amount": round(amt, 2),
                    "prediction": pred_label,
                    "risk_score": round(risk_score, 2),
                    "risk_category": pred.risk_category if pred else "SUSPICIOUS",
                    "status": pred.status if pred else "REVIEW",
                    "is_demo_data": bool(tx.is_demo_data),
                    "created_at": tx.created_at.isoformat(),
                }
            )

        t_bucket = type_agg[tx.tx_type]
        t_bucket["type"] = tx.tx_type
        t_bucket["count"] += 1
        t_bucket["amount"] = round(t_bucket["amount"] + amt, 2)
        if pred_label == "Fraudulent":
            t_bucket["fraud_count"] += 1
        elif pred_label == "Suspicious":
            t_bucket["suspicious_count"] += 1

        time_label = tx.created_at.strftime("%m-%d %H:00")
        h_bucket = hourly_agg[time_label]
        h_bucket["bucket"] = time_label
        h_bucket["total"] += 1
        h_bucket["volume"] = round(h_bucket["volume"] + amt, 2)
        if pred_label == "Fraudulent":
            h_bucket["fraud"] += 1
        elif pred_label == "Suspicious":
            h_bucket["suspicious"] += 1
        else:
            h_bucket["legit"] += 1

    flagged_total = fraud + suspicious
    fraud_detection_rate = round((flagged_total / total) * 100.0, 2) if total > 0 else 0.0

    recent_transactions = [
        {
            "id": tx.id,
            "transaction_code": tx.transaction_code,
            "type": tx.tx_type,
            "amount": round(float(tx.amount), 2),
            "created_at": tx.created_at.isoformat(),
            "prediction": tx.prediction.prediction if tx.prediction else "Unknown",
            "fraud_probability_pct": round(float(tx.prediction.fraud_probability) * 100.0, 2) if tx.prediction else 0.0,
            "risk_score": round(float(tx.prediction.risk_score), 2) if tx.prediction else 0.0,
            "risk_category": tx.prediction.risk_category if tx.prediction else "UNKNOWN",
            "status": tx.prediction.status if tx.prediction else "UNKNOWN",
            "is_demo_data": bool(tx.is_demo_data),
        }
        for tx in reversed(transactions[-10:])
    ]

    return {
        "kpis": {
            "total_transactions": total,
            "legitimate_transactions": legit,
            "fraudulent_transactions": fraud,
            "suspicious_transactions": suspicious,
            "total_amount": round(total_amount, 2),
            "fraud_amount": round(fraud_amount, 2),
            "fraud_detection_rate_pct": fraud_detection_rate,
            "demo_data_count": demo_count,
            "live_data_count": live_count,
        },
        "distribution": [
            {"name": "Legitimate", "value": legit},
            {"name": "Suspicious", "value": suspicious},
            {"name": "Fraudulent", "value": fraud},
        ],
        "volume_over_time": list(hourly_agg.values())[-16:],
        "type_distribution": sorted(type_agg.values(), key=lambda x: x["count"], reverse=True),
        "fraudulent_amounts": fraud_amounts_series[-10:],
        "recent_suspicious": list(reversed(recent_suspicious[-6:])),
        "recent_transactions": recent_transactions,
    }


@router.get("/analytics/fraud")
def get_fraud_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    transactions = _scoped_transactions(db, current_user)
    predictor = get_predictor()
    model_metrics = predictor.get_model_metrics()

    risk_bins = [
        {"range": "0-20 (Low)", "min": 0, "max": 20, "count": 0},
        {"range": "20-35 (Guarded)", "min": 20, "max": 35, "count": 0},
        {"range": "35-55 (Suspicious)", "min": 35, "max": 55, "count": 0},
        {"range": "55-70 (Elevated)", "min": 55, "max": 70, "count": 0},
        {"range": "70-100 (High Risk)", "min": 70, "max": 101, "count": 0},
    ]

    type_fraud = defaultdict(lambda: {"type": "", "legitimate": 0, "suspicious": 0, "fraudulent": 0, "fraud_volume": 0.0})
    amount_buckets = [
        {"bucket": "< $1K", "max": 1000, "legit": 0, "flagged": 0},
        {"bucket": "$1K - $10K", "max": 10000, "legit": 0, "flagged": 0},
        {"bucket": "$10K - $50K", "max": 50000, "legit": 0, "flagged": 0},
        {"bucket": "$50K - $250K", "max": 250000, "legit": 0, "flagged": 0},
        {"bucket": "> $250K", "max": float("inf"), "legit": 0, "flagged": 0},
    ]
    trend_map = defaultdict(lambda: {"period": "", "legitimate": 0, "suspicious": 0, "fraudulent": 0})

    for tx in transactions:
        pred = tx.prediction
        pred_label = pred.prediction if pred else "Legitimate"
        score = float(pred.risk_score) if pred else 0.0
        amt = float(tx.amount)

        for rb in risk_bins:
            if rb["min"] <= score < rb["max"]:
                rb["count"] += 1
                break

        tb = type_fraud[tx.tx_type]
        tb["type"] = tx.tx_type
        if pred_label == "Fraudulent":
            tb["fraudulent"] += 1
            tb["fraud_volume"] = round(tb["fraud_volume"] + amt, 2)
        elif pred_label == "Suspicious":
            tb["suspicious"] += 1
        else:
            tb["legitimate"] += 1

        for ab in amount_buckets:
            if amt < ab["max"]:
                if pred_label in ("Fraudulent", "Suspicious"):
                    ab["flagged"] += 1
                else:
                    ab["legit"] += 1
                break

        period = tx.created_at.strftime("%m-%d %H:00")
        tr = trend_map[period]
        tr["period"] = period
        if pred_label == "Fraudulent":
            tr["fraudulent"] += 1
        elif pred_label == "Suspicious":
            tr["suspicious"] += 1
        else:
            tr["legitimate"] += 1

    return {
        "live_summary": {
            "total_analyzed": len(transactions),
            "risk_distribution": [{"range": rb["range"], "count": rb["count"]} for rb in risk_bins],
            "fraud_by_type": list(type_fraud.values()),
            "fraud_by_amount": [{"bucket": ab["bucket"], "legit": ab["legit"], "flagged": ab["flagged"]} for ab in amount_buckets],
            "fraud_trends": list(trend_map.values())[-16:],
        },
        "model_evaluation": {
            "selected_model": model_metrics.get("selected_model"),
            "selected_metrics": model_metrics.get("selected_metrics"),
            "model_comparison": model_metrics.get("model_comparison", []),
            "dataset_type_breakdown": model_metrics.get("dataset_info", {}).get("type_breakdown", []),
            "dataset_amount_distribution": model_metrics.get("dataset_info", {}).get("amount_distribution", []),
            "feature_importances": model_metrics.get("feature_importances", [])[:10],
        },
    }


@router.get("/model/metrics")
def get_model_metrics():
    """Return persisted ML pipeline evaluation metrics, dataset EDA, and algorithm explanations."""
    predictor = get_predictor()
    return predictor.get_model_metrics()
