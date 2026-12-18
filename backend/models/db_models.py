"""
SQLAlchemy ORM Models for FraudGuard AI.
Tables: users, transactions, fraud_predictions, fraud_alerts, model_metrics, activity_logs.
"""

from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from backend.database.connection import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="user")  # "admin" or "user"
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    transactions = relationship("Transaction", back_populates="user")
    reviewed_alerts = relationship("FraudAlert", back_populates="reviewer")
    activity_logs = relationship("ActivityLog", back_populates="user")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    transaction_code = Column(String(48), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    step = Column(Integer, nullable=False)
    tx_type = Column(String(20), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    oldbalance_orig = Column(Float, nullable=False)
    newbalance_orig = Column(Float, nullable=False)
    oldbalance_dest = Column(Float, nullable=False)
    newbalance_dest = Column(Float, nullable=False)

    sender_balance_diff = Column(Float, nullable=False)
    receiver_balance_diff = Column(Float, nullable=False)
    error_balance_orig = Column(Float, nullable=False)
    error_balance_dest = Column(Float, nullable=False)

    source_mode = Column(String(20), nullable=False, default="single")  # single | batch | demo
    is_demo_data = Column(Boolean, nullable=False, default=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    user = relationship("User", back_populates="transactions")
    prediction = relationship(
        "FraudPrediction",
        back_populates="transaction",
        uselist=False,
        cascade="all, delete-orphan",
    )
    alerts = relationship(
        "FraudAlert",
        back_populates="transaction",
        cascade="all, delete-orphan",
    )


class FraudPrediction(Base):
    __tablename__ = "fraud_predictions"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(
        Integer,
        ForeignKey("transactions.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    model_name = Column(String(80), nullable=False)
    fraud_probability = Column(Float, nullable=False)
    risk_score = Column(Float, nullable=False, index=True)
    prediction = Column(String(30), nullable=False, index=True)  # Legitimate | Suspicious | Fraudulent
    risk_category = Column(String(30), nullable=False, index=True)  # LOW RISK | SUSPICIOUS | HIGH RISK
    status = Column(String(20), nullable=False, index=True)  # CLEARED | REVIEW | FLAGGED
    contributing_factors_json = Column(Text, nullable=False, default="[]")
    engineered_summary_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    transaction = relationship("Transaction", back_populates="prediction")


class FraudAlert(Base):
    __tablename__ = "fraud_alerts"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(
        Integer,
        ForeignKey("transactions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    severity = Column(String(20), nullable=False, index=True)  # MEDIUM | HIGH
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    alert_status = Column(
        String(20), nullable=False, default="OPEN", index=True
    )  # OPEN | INVESTIGATING | RESOLVED | DISMISSED
    reviewed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    transaction = relationship("Transaction", back_populates="alerts")
    reviewer = relationship("User", back_populates="reviewed_alerts")


class ModelMetric(Base):
    __tablename__ = "model_metrics"

    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(80), nullable=False, index=True)
    is_selected = Column(Boolean, nullable=False, default=False)
    accuracy = Column(Float, nullable=False)
    precision = Column(Float, nullable=False)
    recall = Column(Float, nullable=False)
    f1_score = Column(Float, nullable=False)
    roc_auc = Column(Float, nullable=False)
    pr_auc = Column(Float, nullable=False)
    confusion_matrix_json = Column(Text, nullable=False)
    dataset_source = Column(String(120), nullable=False)
    total_samples = Column(Integer, nullable=False)
    trained_at = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(80), nullable=False, index=True)
    resource = Column(String(120), nullable=False)
    details = Column(Text, nullable=False, default="")
    ip_address = Column(String(64), nullable=False, default="127.0.0.1")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    user = relationship("User", back_populates="activity_logs")
