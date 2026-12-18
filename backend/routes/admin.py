"""
Administrator-only routes: user management, fraud alerts, and system activity logs.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload

from backend.database.connection import get_db
from backend.models.db_models import ActivityLog, FraudAlert, Transaction, User
from backend.schemas.schemas import AdminUserUpdateRequest, AlertUpdateRequest
from backend.services.auth_service import log_activity, require_admin


router = APIRouter(prefix="/api/admin", tags=["Administration"])


@router.get("/users")
def list_users(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    items = []
    for u in users:
        tx_count = db.query(Transaction).filter(Transaction.user_id == u.id).count()
        items.append(
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "role": u.role,
                "is_active": u.is_active,
                "transaction_count": tx_count,
                "created_at": u.created_at.isoformat(),
            }
        )
    return {"users": items}


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: AdminUserUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user.id == admin.id and payload.is_active is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own active account.",
        )

    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active

    db.commit()
    db.refresh(user)

    log_activity(
        db,
        action="ADMIN_UPDATE_USER",
        resource=f"user:{user.id}",
        details=f"Updated user {user.email}: role={user.role}, is_active={user.is_active}",
        user_id=admin.id,
        request=request,
    )

    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
    }


@router.get("/alerts")
def list_alerts(
    alert_status: str = Query(default="ALL"),
    severity: str = Query(default="ALL"),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = (
        db.query(FraudAlert)
        .options(
            joinedload(FraudAlert.transaction).joinedload(Transaction.prediction),
            joinedload(FraudAlert.reviewer),
        )
        .order_by(desc(FraudAlert.created_at))
    )

    if alert_status != "ALL":
        query = query.filter(FraudAlert.alert_status == alert_status.upper())
    if severity != "ALL":
        query = query.filter(FraudAlert.severity == severity.upper())

    alerts = query.limit(100).all()
    return {
        "alerts": [
            {
                "id": a.id,
                "transaction_id": a.transaction_id,
                "transaction_code": a.transaction.transaction_code if a.transaction else None,
                "tx_type": a.transaction.tx_type if a.transaction else None,
                "amount": round(float(a.transaction.amount), 2) if a.transaction else 0.0,
                "risk_score": round(float(a.transaction.prediction.risk_score), 2)
                if a.transaction and a.transaction.prediction
                else 0.0,
                "is_demo_data": bool(a.transaction.is_demo_data) if a.transaction else False,
                "severity": a.severity,
                "title": a.title,
                "description": a.description,
                "alert_status": a.alert_status,
                "reviewed_by_email": a.reviewer.email if a.reviewer else None,
                "created_at": a.created_at.isoformat(),
                "updated_at": a.updated_at.isoformat() if a.updated_at else a.created_at.isoformat(),
            }
            for a in alerts
        ]
    }


@router.patch("/alerts/{alert_id}")
def update_alert_status(
    alert_id: int,
    payload: AlertUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    alert = db.query(FraudAlert).filter(FraudAlert.id == alert_id).first()
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fraud alert not found.")

    alert.alert_status = payload.alert_status
    alert.reviewed_by = admin.id
    db.commit()
    db.refresh(alert)

    log_activity(
        db,
        action="ADMIN_UPDATE_ALERT",
        resource=f"alert:{alert.id}",
        details=f"Set alert #{alert.id} status to {alert.alert_status}",
        user_id=admin.id,
        request=request,
    )

    return {
        "id": alert.id,
        "alert_status": alert.alert_status,
        "reviewed_by": admin.email,
    }


@router.get("/logs")
def list_activity_logs(
    limit: int = Query(default=50, ge=1, le=200),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(ActivityLog)
        .options(joinedload(ActivityLog.user))
        .order_by(desc(ActivityLog.created_at))
        .limit(limit)
        .all()
    )
    return {
        "logs": [
            {
                "id": log.id,
                "user_email": log.user.email if log.user else "anonymous",
                "action": log.action,
                "resource": log.resource,
                "details": log.details,
                "ip_address": log.ip_address,
                "created_at": log.created_at.isoformat(),
            }
            for log in logs
        ]
    }
