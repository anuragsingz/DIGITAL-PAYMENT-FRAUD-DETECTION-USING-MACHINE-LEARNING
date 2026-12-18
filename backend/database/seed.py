"""
Database initialization and demonstration data seeder.

Seeds:
1. Clearly documented demonstration accounts (admin + regular analyst)
2. Persisted ML evaluation metrics from ml/saved_model/model_metrics.json
3. Demonstration transactions scored by the REAL trained ML model (tagged is_demo_data=True)
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import os
import uuid
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.models.db_models import (
    ActivityLog,
    FraudAlert,
    FraudPrediction,
    ModelMetric,
    Transaction,
    User,
)
from backend.services.auth_service import hash_password
from backend.services.ml_service import get_predictor


DEMO_TRANSACTIONS = [
    # Legitimate payment & cash-in samples
    {"type": "PAYMENT", "amount": 2450.0, "step": 14, "oldbalanceOrg": 48200.0, "newbalanceOrig": 45750.0, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 42},
    {"type": "CASH_IN", "amount": 38500.0, "step": 38, "oldbalanceOrg": 22000.0, "newbalanceOrig": 60500.0, "oldbalanceDest": 195000.0, "newbalanceDest": 156500.0, "hours_ago": 39},
    {"type": "PAYMENT", "amount": 1120.5, "step": 62, "oldbalanceOrg": 19500.0, "newbalanceOrig": 18379.5, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 35},
    {"type": "CASH_OUT", "amount": 14500.0, "step": 87, "oldbalanceOrg": 92000.0, "newbalanceOrig": 77500.0, "oldbalanceDest": 45000.0, "newbalanceDest": 59500.0, "hours_ago": 31},
    {"type": "TRANSFER", "amount": 28000.0, "step": 110, "oldbalanceOrg": 165000.0, "newbalanceOrig": 137000.0, "oldbalanceDest": 84000.0, "newbalanceDest": 112000.0, "hours_ago": 28},
    {"type": "DEBIT", "amount": 4900.0, "step": 134, "oldbalanceOrg": 31000.0, "newbalanceOrig": 26100.0, "oldbalanceDest": 52000.0, "newbalanceDest": 56900.0, "hours_ago": 25},
    {"type": "PAYMENT", "amount": 6840.0, "step": 158, "oldbalanceOrg": 88400.0, "newbalanceOrig": 81560.0, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 22},
    {"type": "CASH_IN", "amount": 72000.0, "step": 181, "oldbalanceOrg": 51000.0, "newbalanceOrig": 123000.0, "oldbalanceDest": 260000.0, "newbalanceDest": 188000.0, "hours_ago": 19},
    # Fraudulent / High-Risk account drain patterns
    {"type": "TRANSFER", "amount": 485000.0, "step": 218, "oldbalanceOrg": 485000.0, "newbalanceOrig": 0.0, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 16},
    {"type": "CASH_OUT", "amount": 320000.0, "step": 241, "oldbalanceOrg": 320000.0, "newbalanceOrig": 0.0, "oldbalanceDest": 12000.0, "newbalanceDest": 12000.0, "hours_ago": 13},
    {"type": "TRANSFER", "amount": 195000.0, "step": 266, "oldbalanceOrg": 195000.0, "newbalanceOrig": 0.0, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 10},
    {"type": "CASH_OUT", "amount": 640000.0, "step": 289, "oldbalanceOrg": 640000.0, "newbalanceOrig": 0.0, "oldbalanceDest": 45000.0, "newbalanceDest": 685000.0, "hours_ago": 7},
    # Borderline / Suspicious anomalies
    {"type": "TRANSFER", "amount": 54000.0, "step": 313, "oldbalanceOrg": 58000.0, "newbalanceOrig": 4000.0, "oldbalanceDest": 11000.0, "newbalanceDest": 11000.0, "hours_ago": 5},
    {"type": "CASH_OUT", "amount": 96000.0, "step": 337, "oldbalanceOrg": 96500.0, "newbalanceOrig": 500.0, "oldbalanceDest": 0.0, "newbalanceDest": 96000.0, "hours_ago": 3},
    {"type": "PAYMENT", "amount": 3150.0, "step": 350, "oldbalanceOrg": 42000.0, "newbalanceOrig": 38850.0, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 2},
    {"type": "CASH_OUT", "amount": 275000.0, "step": 362, "oldbalanceOrg": 275000.0, "newbalanceOrig": 0.0, "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "hours_ago": 1},
]


def sync_model_metrics(db: Session) -> None:
    """Sync ML model evaluation metrics JSON into the model_metrics database table."""
    predictor = get_predictor()
    metrics_data = predictor.get_model_metrics()
    if not metrics_data:
        return

    existing_count = db.query(ModelMetric).count()
    if existing_count > 0:
        return

    selected_model = metrics_data.get("selected_model", "")
    dataset_source = metrics_data.get("dataset_info", {}).get("source", {}).get("source_type", "paysim")
    total_samples = int(metrics_data.get("dataset_info", {}).get("total_rows", 0))
    trained_at = metrics_data.get("trained_at", "")

    for item in metrics_data.get("model_comparison", []):
        row = ModelMetric(
            model_name=item["model_name"],
            is_selected=(item["model_name"] == selected_model),
            accuracy=item["accuracy"],
            precision=item["precision"],
            recall=item["recall"],
            f1_score=item["f1_score"],
            roc_auc=item["roc_auc"],
            pr_auc=item["pr_auc"],
            confusion_matrix_json=json.dumps(item["confusion_matrix"]),
            dataset_source=dataset_source,
            total_samples=total_samples,
            trained_at=trained_at,
        )
        db.add(row)
    db.commit()


def seed_database(db: Session) -> None:
    """Create demonstration users and model-scored demonstration transactions if empty."""
    settings = get_settings()

    demo_admin_pw = os.getenv("DEMO_ADMIN_PASSWORD")
    demo_user_pw = os.getenv("DEMO_USER_PASSWORD")
    admin_user = db.query(User).filter(User.email == "admin@fraudguard.demo").first()
    analyst_user = db.query(User).filter(User.email == "analyst@fraudguard.demo").first()

    if (admin_user is None and not demo_admin_pw) or (analyst_user is None and not demo_user_pw):
        sync_model_metrics(db)
        return

    if admin_user is None:
        admin_user = User(
            full_name="Security Administrator (Demo)",
            email="admin@fraudguard.demo",
            password_hash=hash_password(demo_admin_pw),
            role="admin",
            is_active=True,
        )
        db.add(admin_user)

    if analyst_user is None:
        analyst_user = User(
            full_name="Risk Analyst (Demo)",
            email="analyst@fraudguard.demo",
            password_hash=hash_password(demo_user_pw),
            role="user",
            is_active=True,
        )
        db.add(analyst_user)

    db.commit()
    db.refresh(admin_user)
    db.refresh(analyst_user)

    sync_model_metrics(db)

    if not settings.seed_demo_data:
        return

    if db.query(Transaction).count() > 0:
        return

    predictor = get_predictor()
    now = datetime.now(timezone.utc)

    for idx, sample in enumerate(DEMO_TRANSACTIONS):
        tx_time = now - timedelta(hours=sample["hours_ago"])
        result = predictor.predict_single(
            sample,
            suspicious_threshold=settings.suspicious_threshold,
            high_risk_threshold=settings.high_risk_threshold,
        )
        eng = result["engineered_summary"]
        tx = Transaction(
            transaction_code=f"TXN-DEMO-{1001 + idx}-{uuid.uuid4().hex[:4].upper()}",
            user_id=analyst_user.id if idx % 2 == 0 else admin_user.id,
            step=sample["step"],
            tx_type=sample["type"],
            amount=sample["amount"],
            oldbalance_orig=sample["oldbalanceOrg"],
            newbalance_orig=sample["newbalanceOrig"],
            oldbalance_dest=sample["oldbalanceDest"],
            newbalance_dest=sample["newbalanceDest"],
            sender_balance_diff=eng["sender_balance_diff"],
            receiver_balance_diff=eng["receiver_balance_diff"],
            error_balance_orig=eng["error_balance_orig"],
            error_balance_dest=eng["error_balance_dest"],
            source_mode="demo",
            is_demo_data=True,
            created_at=tx_time,
        )
        db.add(tx)
        db.flush()

        pred = FraudPrediction(
            transaction_id=tx.id,
            model_name=result["model_name"],
            fraud_probability=result["fraud_probability"],
            risk_score=result["risk_score"],
            prediction=result["prediction"],
            risk_category=result["risk_category"],
            status=result["status"],
            contributing_factors_json=json.dumps(result["contributing_factors"]),
            engineered_summary_json=json.dumps(eng),
            created_at=tx_time,
        )
        db.add(pred)

        if result["prediction"] in ("Fraudulent", "Suspicious"):
            severity = "HIGH" if result["prediction"] == "Fraudulent" else "MEDIUM"
            alert = FraudAlert(
                transaction_id=tx.id,
                severity=severity,
                title=f"{result['risk_category']}: {sample['type']} of ${sample['amount']:,.2f}",
                description=(
                    f"Model {result['model_name']} scored {tx.transaction_code} at "
                    f"{result['risk_score']}/100 ({result['fraud_probability_pct']}% fraud probability)."
                ),
                alert_status="OPEN" if idx < 13 else "INVESTIGATING",
                created_at=tx_time,
                updated_at=tx_time,
            )
            db.add(alert)

    db.add(
        ActivityLog(
            user_id=admin_user.id,
            action="SYSTEM_SEED",
            resource="database",
            details=f"Seeded {len(DEMO_TRANSACTIONS)} model-scored demonstration transactions.",
            ip_address="127.0.0.1",
        )
    )
    db.commit()
