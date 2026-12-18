"""
Prediction routes: single transaction fraud detection & CSV batch analysis.
"""

from __future__ import annotations

import csv
import io
import json
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
import pandas as pd
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database.connection import get_db
from backend.models.db_models import FraudAlert, FraudPrediction, Transaction, User
from backend.schemas.schemas import (
    BatchPredictResponse,
    BatchRowResult,
    PredictionResponse,
    TransactionPredictRequest,
)
from backend.services.auth_service import get_current_user, log_activity
from backend.services.ml_service import get_predictor
from ml.preprocessing import REQUIRED_RAW_COLUMNS, TRANSACTION_TYPES


router = APIRouter(prefix="/api", tags=["Fraud Prediction"])


@router.post("/predict", response_model=PredictionResponse)
def predict_transaction(
    payload: TransactionPredictRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    suspicious_th = (
        payload.suspicious_threshold
        if payload.suspicious_threshold is not None
        else settings.suspicious_threshold
    )
    high_risk_th = (
        payload.high_risk_threshold
        if payload.high_risk_threshold is not None
        else settings.high_risk_threshold
    )
    if suspicious_th >= high_risk_th:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="suspicious_threshold must be strictly less than high_risk_threshold.",
        )

    predictor = get_predictor()
    tx_dict = payload.model_dump()
    result = predictor.predict_single(
        tx_dict,
        suspicious_threshold=suspicious_th,
        high_risk_threshold=high_risk_th,
    )
    eng = result["engineered_summary"]

    tx_code = f"TXN-{uuid.uuid4().hex[:10].upper()}"
    tx = Transaction(
        transaction_code=tx_code,
        user_id=current_user.id,
        step=payload.step,
        tx_type=payload.type,
        amount=payload.amount,
        oldbalance_orig=payload.oldbalanceOrg,
        newbalance_orig=payload.newbalanceOrig,
        oldbalance_dest=payload.oldbalanceDest,
        newbalance_dest=payload.newbalanceDest,
        sender_balance_diff=eng["sender_balance_diff"],
        receiver_balance_diff=eng["receiver_balance_diff"],
        error_balance_orig=eng["error_balance_orig"],
        error_balance_dest=eng["error_balance_dest"],
        source_mode="single",
        is_demo_data=False,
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
    )
    db.add(pred)

    alert_created = False
    if result["prediction"] in ("Fraudulent", "Suspicious"):
        severity = "HIGH" if result["prediction"] == "Fraudulent" else "MEDIUM"
        alert = FraudAlert(
            transaction_id=tx.id,
            severity=severity,
            title=f"{result['risk_category']}: {payload.type} of ${payload.amount:,.2f}",
            description=(
                f"Real-time analysis flagged {tx_code} with {result['fraud_probability_pct']}% "
                f"fraud probability (Risk Score: {result['risk_score']}/100)."
            ),
            alert_status="OPEN",
        )
        db.add(alert)
        alert_created = True

    db.commit()
    db.refresh(tx)

    log_activity(
        db,
        action="SINGLE_PREDICT",
        resource=f"transaction:{tx.transaction_code}",
        details=f"Predicted {result['prediction']} ({result['risk_score']}/100) for {payload.type} ${payload.amount:,.2f}",
        user_id=current_user.id,
        request=request,
    )

    return PredictionResponse(
        transaction_id=tx.id,
        transaction_code=tx.transaction_code,
        model_name=result["model_name"],
        fraud_probability=result["fraud_probability"],
        fraud_probability_pct=result["fraud_probability_pct"],
        risk_score=result["risk_score"],
        prediction=result["prediction"],
        risk_category=result["risk_category"],
        status=result["status"],
        thresholds_used=result["thresholds_used"],
        contributing_factors=result["contributing_factors"],
        engineered_summary=eng,
        alert_created=alert_created,
        created_at=tx.created_at,
    )


@router.post("/predict/batch", response_model=BatchPredictResponse)
async def predict_batch(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV (.csv) files are accepted for batch analysis.",
        )

    raw_bytes = await file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"CSV file exceeds maximum limit of {settings.max_upload_size_mb} MB.",
        )

    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )

    try:
        df = pd.read_csv(io.BytesIO(raw_bytes))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unable to parse CSV file: {exc}",
        ) from exc

    if len(df) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file contains no transaction rows.",
        )

    if len(df) > settings.max_batch_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Batch upload supports up to {settings.max_batch_rows} rows per file.",
        )

    missing_cols = [c for c in REQUIRED_RAW_COLUMNS if c not in df.columns]
    if missing_cols:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"CSV is missing required columns: {', '.join(missing_cols)}",
        )

    # Validate transaction types & numeric fields
    df = df.copy()
    df["type"] = df["type"].astype(str).str.strip().str.upper()
    invalid_types = sorted(set(df["type"].unique()) - set(TRANSACTION_TYPES))
    if invalid_types:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid transaction type(s) found: {invalid_types}. Allowed: {TRANSACTION_TYPES}",
        )

    for num_col in ["step", "amount", "oldbalanceOrg", "newbalanceOrig", "oldbalanceDest", "newbalanceDest"]:
        coerced = pd.to_numeric(df[num_col], errors="coerce")
        if coerced.isna().any():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Column '{num_col}' contains non-numeric or missing values.",
            )
        if (coerced < 0).any() or (num_col == "amount" and (coerced <= 0).any()):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Column '{num_col}' contains invalid negative or zero values.",
            )
        df[num_col] = coerced

    predictor = get_predictor()
    predictions = predictor.predict_batch(
        df,
        suspicious_threshold=settings.suspicious_threshold,
        high_risk_threshold=settings.high_risk_threshold,
    )

    row_results: list[BatchRowResult] = []
    fraud_count = 0
    suspicious_count = 0
    legit_count = 0
    total_amount = 0.0
    flagged_amount = 0.0

    csv_buffer = io.StringIO()
    writer = csv.writer(csv_buffer)
    writer.writerow(
        [
            "transaction_code",
            "step",
            "type",
            "amount",
            "oldbalanceOrg",
            "newbalanceOrig",
            "oldbalanceDest",
            "newbalanceDest",
            "fraud_probability_pct",
            "risk_score",
            "prediction",
            "risk_category",
            "status",
        ]
    )

    for idx, pred_item in enumerate(predictions):
        row = df.iloc[idx]
        amt = float(row["amount"])
        old_o = float(row["oldbalanceOrg"])
        new_o = float(row["newbalanceOrig"])
        old_d = float(row["oldbalanceDest"])
        new_d = float(row["newbalanceDest"])
        step_val = int(row["step"])
        tx_type = str(row["type"])

        tx_code = f"TXN-B-{uuid.uuid4().hex[:8].upper()}"
        total_amount += amt

        if pred_item["prediction"] == "Fraudulent":
            fraud_count += 1
            flagged_amount += amt
        elif pred_item["prediction"] == "Suspicious":
            suspicious_count += 1
            flagged_amount += amt
        else:
            legit_count += 1

        tx = Transaction(
            transaction_code=tx_code,
            user_id=current_user.id,
            step=step_val,
            tx_type=tx_type,
            amount=amt,
            oldbalance_orig=old_o,
            newbalance_orig=new_o,
            oldbalance_dest=old_d,
            newbalance_dest=new_d,
            sender_balance_diff=round(old_o - new_o, 2),
            receiver_balance_diff=round(new_d - old_d, 2),
            error_balance_orig=round(new_o + amt - old_o, 2),
            error_balance_dest=round(old_d + amt - new_d, 2),
            source_mode="batch",
            is_demo_data=False,
        )
        db.add(tx)
        db.flush()

        pred_rec = FraudPrediction(
            transaction_id=tx.id,
            model_name=predictor.model_name,
            fraud_probability=pred_item["fraud_probability"],
            risk_score=pred_item["risk_score"],
            prediction=pred_item["prediction"],
            risk_category=pred_item["risk_category"],
            status=pred_item["status"],
            contributing_factors_json=json.dumps([]),
            engineered_summary_json=json.dumps(
                {
                    "sender_balance_diff": tx.sender_balance_diff,
                    "receiver_balance_diff": tx.receiver_balance_diff,
                    "error_balance_orig": tx.error_balance_orig,
                    "error_balance_dest": tx.error_balance_dest,
                }
            ),
        )
        db.add(pred_rec)

        if pred_item["prediction"] in ("Fraudulent", "Suspicious"):
            db.add(
                FraudAlert(
                    transaction_id=tx.id,
                    severity="HIGH" if pred_item["prediction"] == "Fraudulent" else "MEDIUM",
                    title=f"Batch {pred_item['risk_category']}: {tx_type} of ${amt:,.2f}",
                    description=(
                        f"Batch upload '{file.filename}' flagged {tx_code} with "
                        f"{pred_item['fraud_probability_pct']}% probability."
                    ),
                    alert_status="OPEN",
                )
            )

        row_results.append(
            BatchRowResult(
                row_index=idx + 1,
                transaction_code=tx_code,
                type=tx_type,
                amount=round(amt, 2),
                step=step_val,
                fraud_probability_pct=pred_item["fraud_probability_pct"],
                risk_score=pred_item["risk_score"],
                prediction=pred_item["prediction"],
                risk_category=pred_item["risk_category"],
                status=pred_item["status"],
            )
        )

        writer.writerow(
            [
                tx_code,
                step_val,
                tx_type,
                round(amt, 2),
                old_o,
                new_o,
                old_d,
                new_d,
                pred_item["fraud_probability_pct"],
                pred_item["risk_score"],
                pred_item["prediction"],
                pred_item["risk_category"],
                pred_item["status"],
            ]
        )

    db.commit()

    log_activity(
        db,
        action="BATCH_PREDICT",
        resource=f"batch:{file.filename}",
        details=f"Analyzed {len(df)} rows: {fraud_count} fraudulent, {suspicious_count} suspicious, {legit_count} legitimate.",
        user_id=current_user.id,
        request=request,
    )

    return BatchPredictResponse(
        total_rows=len(row_results),
        fraudulent_count=fraud_count,
        suspicious_count=suspicious_count,
        legitimate_count=legit_count,
        total_amount=round(total_amount, 2),
        flagged_amount=round(flagged_amount, 2),
        model_name=predictor.model_name,
        results=row_results,
        csv_content=csv_buffer.getvalue(),
    )
